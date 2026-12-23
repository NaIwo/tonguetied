// What somebody has done and what has come of it, in numbers. Only what is known for sure.
import { and, eq, exists, gt, gte, isNotNull, isNull, notExists, or, sql } from 'drizzle-orm';
import { unionAll } from 'drizzle-orm/pg-core';
import { LEVELS } from '../levels.ts';
import { unitsOf } from '../path.ts';
import { HARD_AFTER, LEVELS_OF_WORDS, type WordLevel } from '../words.ts';
import type { Clock } from './day.ts';
import { db } from './db.ts';
import type { Learner } from './learner.ts';
import type { Path } from './path.ts';
import { cards, courses, exercises, lessons, messages, reviews, rounds, texts, words } from './schema.ts';

const WEEK = 7;
const WEEKS_SHOWN = 5;

/** How many days to look back on: whole weeks, and none from before there was anything. */
export const daysToShow = (startedAt: Date, { daysSince }: Pick<Clock, 'daysSince'>) =>
	WEEK * Math.min(WEEKS_SHOWN, Math.max(1, Math.ceil((daysSince(startedAt) + 1) / WEEK)));

/** No more bars than there are weeks in a year. */
const BARS_MOST = 52;

/**
 * The moments at which the bars of the chart begin, the last of them with today in it: one for each of
 * the last days, or for all there has been, one for so many weeks. `step` is how many days are in each.
 */
export function barsFor(startedAt: Date, clock: Pick<Clock, 'daysSince' | 'startOfDay'>, isAll = false) {
	const days = daysToShow(startedAt, clock);
	const weeks = Math.ceil((clock.daysSince(startedAt) + 1) / WEEK);
	const hasMore = weeks > WEEKS_SHOWN;
	const step = isAll && hasMore ? WEEK * Math.ceil(weeks / BARS_MOST) : 1;
	const bars = step === 1 ? days : Math.ceil((weeks * WEEK) / step);
	const starts = Array.from({ length: bars }, (_, index) => clock.startOfDay(step * (index - bars) + 1));
	return { starts, step, hasMore };
}

export async function startOf(courseId: string) {
	const [course] = await db
		.select({ at: courses.createdAt })
		.from(courses)
		.where(eq(courses.id, courseId));
	return course?.at ?? new Date();
}

export const DOINGS = ['lesson', 'practice', 'listening', 'reading', 'words'] as const;
export type Doing = (typeof DOINGS)[number];

/**
 * What they did from each of these moments to the next, and since the last: messages they wrote or said
 * in lessons, exercises, exercises about recordings, texts read to the end, and answers to flashcards.
 * `extra` adds up what else there is to say: messages that were said, exercises that were right, and the
 * time the answers took, in milliseconds. Exercises that came back are left out, as they had seen the answer.
 */
export async function listDays(courseId: string, starts: Date[]) {
	const since = starts[0]!;
	const edges = sql.join(starts.map((start) => sql`${start.toISOString()}::timestamptz`), sql`, `);
	// Counted from 1.
	const dayOf = (at: unknown) => sql<number>`width_bucket(${at}, array[${edges}])`.mapWith(Number);
	const what = (doing: Doing, at: unknown, extra = sql`0`) => ({
		doing: sql<Doing>`${doing}::text`.as('doing'),
		day: dayOf(at).as('day'),
		times: sql`count(*)`.mapWith(Number).as('times'),
		extra: sql`coalesce(${extra}, 0)::float8`.mapWith(Number).as('extra')
	});
	const answered = (doing: Doing, isAboutClip: boolean) =>
		db
			.select(
				what(
					doing,
					exercises.answeredAt,
					sql`count(*) filter (where ${exercises.result} in ('right', 'close'))`
				)
			)
			.from(exercises)
			.innerJoin(rounds, eq(rounds.id, exercises.roundId))
			.where(
				and(
					eq(rounds.courseId, courseId),
					gte(exercises.answeredAt, since),
					isNotNull(exercises.result),
					sql`${exercises.content} ->> 'again' is null`,
					isAboutClip ? isNotNull(rounds.clipId) : isNull(rounds.clipId)
				)
			)
			.groupBy(sql`2`);
	const rows = await unionAll(
		db
			.select(what('lesson', messages.createdAt, sql`count(${messages.takeId})`))
			.from(messages)
			.innerJoin(lessons, eq(lessons.id, messages.lessonId))
			.where(
				and(
					eq(lessons.courseId, courseId),
					eq(messages.author, 'learner'),
					gte(messages.createdAt, since)
				)
			)
			.groupBy(sql`2`),
		answered('practice', false),
		answered('listening', true),
		db
			.select(what('reading', texts.finishedAt))
			.from(texts)
			.where(and(eq(texts.courseId, courseId), gte(texts.finishedAt, since)))
			.groupBy(sql`2`),
		db
			.select(what('words', reviews.at, sql`sum(${reviews.took})`))
			.from(reviews)
			.innerJoin(cards, eq(cards.id, reviews.cardId))
			.innerJoin(words, eq(words.id, cards.wordId))
			.where(and(eq(words.courseId, courseId), gte(reviews.at, since)))
			.groupBy(sql`2`)
	);
	return DOINGS.map((doing) => {
		const theirs = rows.filter((row) => row.doing === doing);
		const sum = (of: 'times' | 'extra') => theirs.reduce((sum, row) => sum + row[of], 0);
		return {
			doing,
			days: starts.map((_, index) => theirs.find(({ day }) => day === index + 1)?.times ?? 0),
			total: sum('times'),
			extra: sum('extra')
		};
	});
}

const LONG = 21;
type Change = { word: string; card: string; at: Date; isLong: boolean };

/**
 * How many more words were known at each of these moments than at the first: a word is, as long as none of
 * its cards that were ever asked comes back sooner than in three weeks. `changes` are in their order.
 */
export function countGained(changes: Change[], moments: Date[]) {
	const words = new Map<string, Map<string, boolean>>();
	let known = 0;
	let next = 0;
	const counts = moments.map((moment) => {
		for (; next < changes.length && changes[next]!.at <= moment; next++) {
			const { word, card, isLong } = changes[next]!;
			const cards = words.get(word) ?? new Map<string, boolean>();
			const isKnown = () => cards.size > 0 && [...cards.values()].every(Boolean);
			const before = isKnown();
			words.set(word, cards.set(card, isLong));
			known += Number(isKnown()) - Number(before);
		}
		return known;
	});
	return counts.map((count) => count - (counts[0] ?? 0));
}

/**
 * How many words they knew at each of these moments and how many they do now, `known`. It is counted back
 * from now, as for some words nobody knows since when: those are known since they were saved.
 */
export async function listKnown(courseId: string, moments: Date[], known: number, now = new Date()) {
	const isLong = sql<boolean>`${reviews.interval} >= ${LONG}`;
	const own = and(eq(words.courseId, courseId), eq(words.known, false));
	const all = db.$with('all_reviews').as(
		db
			.select({
				word: sql<string>`${words.id}`.as('word'),
				card: sql<string>`${cards.id}`.as('card'),
				at: reviews.at,
				isLong: isLong.as('is_long'),
				wasLong: sql<boolean | null>`lag(${isLong}) over (partition by ${cards.id} order by ${reviews.at})`.as('was_long')
			})
			.from(reviews)
			.innerJoin(cards, eq(cards.id, reviews.cardId))
			.innerJoin(words, eq(words.id, cards.wordId))
			.where(own)
	);
	const wasReviewed = db
		.select({ id: reviews.id })
		.from(reviews)
		.innerJoin(cards, eq(cards.id, reviews.cardId))
		.where(eq(cards.wordId, words.id));
	const isLongNow = db
		.select({ id: cards.id })
		.from(cards)
		.where(and(eq(cards.wordId, words.id), gte(cards.interval, LONG)));
	const [changes, others] = await Promise.all([
		db
			.with(all)
			.select({ word: all.word, card: all.card, at: all.at, isLong: all.isLong })
			.from(all)
			.where(sql`${all.isLong} is distinct from ${all.wasLong}`)
			.orderBy(all.at),
		db
			.select({ at: words.createdAt })
			.from(words)
			.where(
				and(
					eq(words.courseId, courseId),
					gt(words.createdAt, moments[0] ?? now),
					or(words.known, and(exists(isLongNow), notExists(wasReviewed)))
				)
			)
	]);
	const times = [...moments, now];
	const gained = countGained(changes, times).map(
		(gain, index) => gain + others.filter(({ at }) => at <= times[index]!).length
	);
	return gained.map((gain) => Math.max(0, known - (gained.at(-1) ?? 0) + gain));
}

/** As `countLevels(await listWords(…))`, without reading all of them. */
export async function countWords(courseId: string) {
	const isAsked = sql`${cards.state} <> 'new'`;
	const own = db.$with('own').as(
		db
			.select({
				known: words.known,
				asked: sql<number>`count(*) filter (where ${isAsked})`.as('asked'),
				isInWork:
					sql<boolean>`coalesce(bool_or(${cards.state} in ('learning', 'relearning') or (${cards.state} = 'new' and not ${cards.suspended})), false)`.as(
						'is_in_work'
					),
				days: sql<number>`min(${cards.interval}) filter (where ${isAsked})`.as('days'),
				lapses: sql<number>`coalesce(max(${cards.lapses}), 0)`.as('lapses')
			})
			.from(words)
			.leftJoin(cards, eq(cards.wordId, words.id))
			.where(eq(words.courseId, courseId))
			.groupBy(words.id)
	);
	const level = sql<WordLevel>`case
		when ${own.known} then 'known'
		when ${own.asked} = 0 then 'saved'
		when ${own.isInWork} then 'learning'
		when ${own.days} >= 21 then 'known'
		when ${own.days} >= 7 then 'familiar'
		else 'learning' end`;
	const rows = await db
		.with(own)
		.select({
			level,
			words: sql`count(*)`.mapWith(Number),
			hard: sql`count(*) filter (where not ${own.known} and ${own.lapses} >= ${HARD_AFTER})`.mapWith(Number)
		})
		.from(own)
		.groupBy(sql`1`);
	const of = (level: WordLevel) => rows.find((row) => row.level === level)?.words ?? 0;
	return {
		levels: Object.fromEntries(LEVELS_OF_WORDS.map((level) => [level, of(level)])) as Record<WordLevel, number>,
		all: rows.reduce((sum, { words }) => sum + words, 0),
		hard: rows.reduce((sum, { hard }) => sum + hard, 0)
	};
}

/**
 * What they can do of each level: `shown` by what they did, `begun` when that was only once yet, and
 * `claimed` because they say they know the unit. Their own level, and all others in which there is something.
 */
export const countCanDos = ({ progress, begunIn, states }: Pick<Path, 'progress' | 'begunIn' | 'states'>, own: Learner['level']) =>
	LEVELS.map((level) => {
		const units = unitsOf(level).map(({ id, can }) => {
			const shown = progress.get(id)?.length ?? 0;
			const isClaimed = states.get(id) === 'claimed';
			return {
				...{ of: can.length, shown, begun: isClaimed ? 0 : (begunIn.get(id)?.length ?? 0) },
				claimed: isClaimed ? can.length - shown : 0
			};
		});
		const sum = (of: 'of' | 'shown' | 'begun' | 'claimed') => units.reduce((sum, unit) => sum + unit[of], 0);
		return { level, of: sum('of'), shown: sum('shown'), begun: sum('begun'), claimed: sum('claimed') };
	}).filter(({ level, shown, begun, claimed }) => level === own || shown || begun || claimed);
