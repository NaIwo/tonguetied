// Everything somebody has begun or asked for, whatever place it belongs to: rounds, recordings, texts
// and talks, each with how far it is. This is the one way to ask for them. Nothing is left out: what
// could not be made says so, also when the app was stopped in the middle of it.
import { and, count, eq, gt, inArray, isNull, max, sql } from 'drizzle-orm';
import { countExercises, FORGOTTEN_AFTER, NEW_AT_ONCE, type Begun, type State } from '../begun.ts';
import type { Level } from '../levels.ts';
import type { WorkKind } from '../making.ts';
import { findUnit } from '../path.ts';
import { KIND_NAMES, minutesFor } from '../reading.ts';
import type { Clock } from './day.ts';
import { db } from './db.ts';
import { currentJob } from './jobs.ts';
import { explainedIn, type Learner } from './learner.ts';
import { listSeenGuides } from './learn/store.ts';
import { isPractice, titleOf as titleOfRound } from './practice/rounds.ts';
import {
	clips,
	exercises,
	lessons,
	messages,
	rounds,
	textPages,
	texts,
	works
} from './schema.ts';
import { titleOf as titleOfLesson } from './teacher/lessons.ts';
import type { Way } from './ways.ts';
import { CUT_OFF, failureOf, makingOf, workJob, type Work } from './works.ts';

type Found = Omit<Begun, 'when' | 'isNew'> & { work: Work | null };
/** All of a course, or only these. */
type Which = { courseId: string; ids?: string[] | undefined };

const latest = (...dates: (Date | null | undefined)[]) =>
	new Date(Math.max(...dates.map((date) => date?.getTime() ?? 0)));

/** What there is to say while nobody has done anything with it. */
async function untouched(kind: WorkKind, id: string, work: Work | null, isThere: boolean): Promise<State> {
	const making = await makingOf(kind, id, work);
	if (making) return { is: 'making', ...making };
	if (isThere) return { is: 'ready' };
	// The files a text was in are not kept.
	return { is: 'failed', why: failureOf(kind, id, work) ?? CUT_OFF, canRetry: work?.kind !== 'copy' };
}

const isOwn = sql`${exercises.content} ->> 'again' is null`;
/** Of a round, without what came back at its end. */
const counts = {
	total: sql<number>`count(${exercises.id}) filter (where ${isOwn})`.mapWith(Number),
	done: sql<number>`count(${exercises.result}) filter (where ${isOwn})`.mapWith(Number),
	right: sql<number>`count(${exercises.id}) filter (where ${isOwn} and ${exercises.result} <> 'wrong')`.mapWith(Number),
	left: sql<number>`count(${exercises.id}) filter (where ${exercises.result} is null)`.mapWith(Number),
	answeredAt: max(exercises.answeredAt)
};

async function findRounds({ courseId, ids }: Which): Promise<Found[]> {
	const rows = await db
		.select({ round: rounds, work: works, ...counts })
		.from(rounds)
		.leftJoin(exercises, eq(exercises.roundId, rounds.id))
		.leftJoin(works, eq(works.roundId, rounds.id))
		.where(and(eq(rounds.courseId, courseId), isPractice, ids && inArray(rounds.id, ids)))
		.groupBy(rounds.id, works.id);
	return Promise.all(
		rows.map(async ({ round, work, total, done, right, left, answeredAt }) => {
			const { id, unit, length, finishedAt } = round;
			const isComplete = total > 0 && !currentJob(workJob('round', id)) && !failureOf('round', id, work);
			const of = isComplete ? total : Math.max(length, total);
			const state: State = !done
				? await untouched('round', id, work, total > 0)
				: finishedAt
					? { is: 'done', right, of: total }
					: { is: 'begun', done, of, left };
			return {
				...{ way: 'practice' as const, id, href: `/practice/${id}`, unit, state, work },
				...{ what: countExercises(of), title: titleOfRound(round) },
				at: +latest(answeredAt, round.createdAt)
			};
		})
	);
}

async function findClips({ courseId, ids }: Which, lang: string): Promise<Found[]> {
	const rows = await db
		.select({ clip: clips, finishedAt: rounds.finishedAt, work: works, ...counts })
		.from(clips)
		.leftJoin(rounds, eq(rounds.clipId, clips.id))
		.leftJoin(exercises, eq(exercises.roundId, rounds.id))
		.leftJoin(works, eq(works.clipId, clips.id))
		.where(and(eq(clips.courseId, courseId), ids && inArray(clips.id, ids)))
		.groupBy(clips.id, rounds.id, works.id);
	return Promise.all(
		rows.map(async ({ clip, finishedAt, work, total, done, right, left, answeredAt }) => {
			const { id, unit, title, about } = clip;
			/** There are none about it, so to have heard it is all. */
			const isHeard = title && !total && (!work || work.openedAt);
			const state: State = isHeard
				? { is: 'done' }
				: !done
					? await untouched('clip', id, work, Boolean(title))
					: finishedAt
						? { is: 'done', right, of: total }
						: { is: 'begun', done, of: total, left };
			return {
				...{ way: 'listening' as const, id, href: `/listening/${id}`, unit, state, work },
				...{ what: 'A recording', title: title || about || findUnit(unit)?.title || '' },
				lang: title ? lang : undefined,
				at: +latest(answeredAt, work?.openedAt, clip.createdAt)
			};
		})
	);
}

/** Only what they have begun: what is written ahead is no news to anybody. */
async function findGuides({ courseId }: Which): Promise<Found[]> {
	const guides = await listSeenGuides(courseId);
	if (!guides.length) return [];
	const rows = await db
		.select({ guide: rounds.guideId, ...counts })
		.from(rounds)
		.innerJoin(exercises, eq(exercises.roundId, rounds.id))
		.where(inArray(rounds.guideId, guides.map(({ id }) => id)))
		.groupBy(rounds.guideId);
	return guides.map(({ id, unit, createdAt, finishedAt }) => {
		const { total: of = 0, done = 0, right = 0, left = 0, answeredAt } = rows.find(({ guide }) => guide === id) ?? {};
		return {
			...{ way: 'learn' as const, id, href: `/learn/${unit}`, unit, work: null },
			...{ what: 'A guided lesson', title: findUnit(unit)?.title ?? '' },
			state: finishedAt ? { is: 'done', right, of } : { is: 'begun', done, of, left },
			at: +latest(answeredAt, finishedAt, createdAt)
		} satisfies Found;
	});
}

/** Words from where they are to the end. Counting what is between them is quick, also in a novel. */
const wordsLeft = sql<number>`coalesce(sum(length(${textPages.body}) - length(replace(${textPages.body}, ' ', '')) + 1)
	filter (where ${textPages.number} >= ${texts.position}), 0)`.mapWith(Number);

/** For what has none of its own, as it does not come from a cover. */
const COVERS = { story: 'book', article: 'newspaper', letter: 'letter', dialogue: 'people' } as const;

/** What it is: "Story", or where it is from. */
function sourceOf({ request, sources }: typeof texts.$inferSelect) {
	if (!request) return URL.parse(sources[0] ?? '')?.hostname.replace(/^www\./, '') ?? 'Your own';
	return 'about' in request ? (request.kind ? KIND_NAMES[request.kind] : 'Text') : 'Made easier';
}

async function findTexts({ courseId, ids }: Which, lang: string, level: Level): Promise<Found[]> {
	const rows = await db
		.select({ text: texts, work: works, pages: count(textPages.id), words: wordsLeft })
		.from(texts)
		.leftJoin(textPages, eq(textPages.textId, texts.id))
		.leftJoin(works, eq(works.textId, texts.id))
		.where(and(eq(texts.courseId, courseId), ids && inArray(texts.id, ids)))
		.groupBy(texts.id, works.id);
	return Promise.all(
		rows.map(async ({ text, work, pages, words }) => {
			const { id, unit, title, request, position, readAt, finishedAt } = text;
			const about = request && 'about' in request ? request.about : '';
			const state: State = finishedAt
				? { is: 'done' }
				: readAt && title
					? { is: 'begun', done: position, of: pages }
					: await untouched('text', id, work, Boolean(title));
			return {
				...{ way: 'reading' as const, id, href: `/reading/${id}`, unit, state, work },
				...{ what: 'A text', title: title || about || findUnit(unit)?.title || '' },
				lang: title ? lang : undefined,
				about: [sourceOf(text), `${minutesFor(words, level)} min${position > 1 ? ' left' : ''}`],
				drawing: request && 'about' in request ? (request.drawing ?? COVERS[request.kind ?? 'story']) : undefined,
				at: +latest(readAt, text.createdAt)
			};
		})
	);
}

/** In seconds. Whoever says nothing for longer than this has done something else. */
const LONGEST_PAUSE = 180;

/** Those in which nobody has said anything are there again when the next one begins. */
async function findTalks({ courseId }: Which, lang: string): Promise<Found[]> {
	const said = sql`count(*) filter (where ${messages.author} = 'learner')`;
	const before = sql`lag(${messages.createdAt}) over (partition by ${messages.lessonId} order by ${messages.id})`;
	const pauses = db
		.select({
			id: messages.id,
			// Nothing comes before the first one.
			seconds:
				sql`least(coalesce(extract(epoch from ${messages.createdAt} - ${before}), 0), ${LONGEST_PAUSE})`.as(
					'seconds'
				)
		})
		.from(messages)
		.innerJoin(lessons, eq(lessons.id, messages.lessonId))
		.where(eq(lessons.courseId, courseId))
		.as('pauses');
	const rows = await db
		.select({
			lesson: lessons,
			at: max(messages.createdAt),
			seconds: sql`coalesce(sum(${pauses.seconds}), 0)`.mapWith(Number),
			isOver: sql<boolean>`coalesce(${lessons.reviewedUpTo}::text >= max(${messages.id}::text), false)`
		})
		.from(lessons)
		.innerJoin(messages, eq(messages.lessonId, lessons.id))
		.innerJoin(pauses, eq(pauses.id, messages.id))
		.where(eq(lessons.courseId, courseId))
		.groupBy(lessons.id)
		.having(gt(said, 0));
	return rows.map(({ lesson, at, seconds, isOver }) => ({
		...{ way: 'lesson' as const, id: lesson.id, href: `/lessons/${lesson.id}`, unit: lesson.unit },
		...{ what: 'A talk', title: titleOfLesson(lesson), lang: lesson.title ? lang : undefined },
		...{ state: { is: isOver ? 'done' : 'begun', minutes: Math.max(1, Math.round(seconds / 60)) }, work: null },
		at: +latest(at, lesson.createdAt)
	}));
}

const DAY_OF_YEAR = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const WITH_YEAR = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });
const MANY_DAYS = 300;

/** The day of something, where they are. */
export function describeDay(moment: Date, clock: Clock) {
	const days = clock.daysSince(moment);
	if (days <= 0) return 'today';
	if (days === 1) return 'yesterday';
	return (days < MANY_DAYS ? DAY_OF_YEAR : WITH_YEAR).format(clock.dateOf(moment));
}

const find = (learner: Learner, way: Way, ids?: string[]) => {
	const { courseId, learning, level } = learner;
	const which = { courseId, ids };
	switch (way) {
		case 'learn':
			return findGuides(which);
		case 'lesson':
			return findTalks(which, explainedIn(learner).code);
		case 'practice':
			return findRounds(which);
		case 'listening':
			return findClips(which, learning.code);
		case 'reading':
			return findTexts(which, learning.code, level);
	}
};

function inOrder(found: Found[], clock: Clock): Begun[] {
	const oldest = clock.startOfDay(-FORGOTTEN_AFTER);
	const count = new Map<Way, number>();
	return found
		.sort((a, b) => b.at - a.at)
		.map(({ work, ...one }) => {
			const before = count.get(one.way) ?? 0;
			const isNew = work !== null && !work.openedAt && work.startedAt > oldest && before < NEW_AT_ONCE;
			if (isNew) count.set(one.way, before + 1);
			return { ...one, isNew, when: describeDay(new Date(one.at), clock) };
		});
}

const EVERYWHERE: Way[] = ['learn', 'lesson', 'practice', 'listening', 'reading'];

/** Everything of a place, or of all of them, the latest first. */
export const listBegun = async (learner: Learner, clock: Clock, way?: Way) =>
	inOrder((await Promise.all((way ? [way] : EVERYWHERE).map((one) => find(learner, one)))).flat(), clock);

const FEW = 3;
/**
 * As many of these as a place shows, and how many there are. `?all` in its address asks for all. What is
 * new stands above, see News.svelte.
 */
export function fewOf(begun: Begun[], { searchParams }: URL) {
	const items = begun.filter(({ isNew }) => !isNew);
	return { items: searchParams.has('all') ? items : items.slice(0, FEW), total: items.length };
}

/**
 * What they have asked for and not seen yet: being made, ready, or not made after all. This is asked
 * with every page, so it looks only at these.
 */
export async function listNews(learner: Learner, clock: Clock): Promise<Begun[]> {
	const unseen = await db
		.select()
		.from(works)
		.where(
			and(
				eq(works.courseId, learner.courseId),
				isNull(works.openedAt),
				gt(works.startedAt, clock.startOfDay(-FORGOTTEN_AFTER))
			)
		);
	const all: [Way, (string | null)[]][] = [
		['practice', unseen.map(({ roundId }) => roundId)],
		['listening', unseen.map(({ clipId }) => clipId)],
		['reading', unseen.map(({ textId }) => textId)]
	];
	const found = await Promise.all(
		all.map(([way, some]) => {
			const ids = some.filter((id) => id !== null);
			return ids.length ? find(learner, way, ids) : [];
		})
	);
	// Whoever has begun with the first few of it has not seen the rest.
	const news = found.flat().map(async (one): Promise<Found> => {
		if (one.state.is !== 'begun' && one.state.is !== 'done') return one;
		const making = one.work && (await makingOf(one.work.kind, one.id, one.work));
		return { ...one, state: making ? { is: 'making', ...making } : { is: 'ready' } };
	});
	return inOrder(await Promise.all(news), clock).filter(({ isNew }) => isNew);
}
