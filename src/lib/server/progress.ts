// What somebody has done and what has come of it, in numbers. Only what is known for sure.
import { and, eq, gt, gte, isNotNull, isNull, or, sql } from 'drizzle-orm';
import { unionAll } from 'drizzle-orm/pg-core';
import { LEVELS } from '../levels.ts';
import { unitsOf } from '../path.ts';
import { HARD_AFTER, LEVELS_OF_WORDS, type WordLevel } from '../words.ts';
import type { Clock } from './day.ts';
import { db } from './db.ts';
import { listOpenMistakes, type Learner } from './learner.ts';
import type { Path } from './path.ts';
import { cards, courses, exercises, lessons, messages, mistakes, reviews, rounds, texts, words } from './schema.ts';

const WEEK = 7;
const WEEKS_SHOWN = 5;

/** How many days to look back on: whole weeks, and none from before there was anything. */
export const daysToShow = (startedAt: Date, { daysSince }: Pick<Clock, 'daysSince'>) =>
	WEEK * Math.min(WEEKS_SHOWN, Math.max(1, Math.ceil((daysSince(startedAt) + 1) / WEEK)));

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
 * What they did on each of the last days, today last: messages they wrote or said in lessons,
 * exercises, exercises about recordings, texts read to the end, and answers to flashcards. `extra`
 * adds up what else there is to say: messages that were said, and the time cards took, in milliseconds.
 */
export async function listDays(courseId: string, { startOfDay }: Clock, days: number) {
	const starts = Array.from({ length: days }, (_, index) => startOfDay(index + 1 - days));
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
			.select(what(doing, exercises.answeredAt))
			.from(exercises)
			.innerJoin(rounds, eq(rounds.id, exercises.roundId))
			.where(
				and(
					eq(rounds.courseId, courseId),
					gte(exercises.answeredAt, since),
					isNotNull(exercises.result),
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
 * What they can do of each level: `shown` by what they did, `claimed` because they say they know the
 * unit. Their own level, and all others in which there is something.
 */
export const countCanDos = ({ progress, states }: Pick<Path, 'progress' | 'states'>, own: Learner['level']) =>
	LEVELS.map((level) => {
		const units = unitsOf(level).map(({ id, can }) => {
			const shown = progress.get(id)?.length ?? 0;
			return { of: can.length, shown, claimed: states.get(id) === 'claimed' ? can.length - shown : 0 };
		});
		const sum = (of: 'of' | 'shown' | 'claimed') => units.reduce((sum, unit) => sum + unit[of], 0);
		return { level, of: sum('of'), shown: sum('shown'), claimed: sum('claimed') };
	}).filter(({ level, shown, claimed }) => level === own || shown || claimed);

/** Mistakes to come back to, without those they only want to see once the lesson is over. */
export async function listMistakesToShow(courseId: string, most: number) {
	const [open, held] = await Promise.all([
		listOpenMistakes(courseId),
		db
			.select({ id: mistakes.id })
			.from(mistakes)
			.innerJoin(messages, eq(messages.id, mistakes.messageId))
			.innerJoin(lessons, eq(lessons.id, messages.lessonId))
			.where(
				and(
					eq(mistakes.courseId, courseId),
					isNull(mistakes.fixedAt),
					mistakes.isHeld,
					or(isNull(lessons.reviewedUpTo), gt(messages.id, lessons.reviewedUpTo))
				)
			)
	]);
	const hidden = new Set(held.map(({ id }) => id));
	return open
		.map(({ ids, ...mistake }) => ({ ...mistake, times: ids.filter((id) => !hidden.has(id)).length }))
		.filter(({ times }) => times)
		.slice(0, most)
		.map(({ wrong, right, why, times }) => ({ wrong, right, why, times }));
}
