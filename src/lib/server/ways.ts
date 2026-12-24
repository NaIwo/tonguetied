// The ways into a unit of the path: what somebody has done in it, and what to do next, there and on a day.
import { and, eq, exists, gt, inArray, isNotNull, max, notExists, or, sql } from 'drizzle-orm';
import { waitingFor, type Begun } from '../begun.ts';
import { findUnit, toLearner } from '../path.ts';
import { listBegun } from './begun.ts';
import { clockIn } from './day.ts';
import { areBehind } from '../steps.ts';
import { db } from './db.ts';
import { hasJustFailed } from './jobs.ts';
import type { Learner } from './learner.ts';
import { getPath } from './path.ts';
import { findGuide, guideJob } from './learn/store.ts';
import { askForGuide, stateOfGuide } from './learn/writer.ts';
import { claudeLimit } from './limits.ts';
import { isPractice } from './practice/rounds.ts';
import { clips, guides, lessons, messages, rounds, texts } from './schema.ts';
import { sizeOf } from './sizes.ts';
import { LONG_TALK } from './teacher/lessons.ts';
import { listOpenLessons } from './teacher/teacher.ts';

/** In the order in which they build on each other. */
const WAYS = ['learn', 'lesson', 'practice', 'listening', 'reading'] as const;
export type Way = (typeof WAYS)[number];
export type Done = Record<Way, Date | null>;
export const NOTHING: Done = { learn: null, lesson: null, practice: null, listening: null, reading: null };

/** They have done something else in it already, so nobody is sent back to where it begins. */
const hasGoneOn = ({ learn: _, ...others }: Done) => Object.values(others).some(Boolean);

const isStillOpen = (way: Way, done: Done) => !done[way] && (way !== 'learn' || !hasGoneOn(done));

/**
 * What to do next: first what is new, then talking and practising in turns. Those who do not listen much get
 * that last, but nobody is sent back to a step that is behind them while another one is open.
 */
export function mainWay(done: Done, listens: boolean): Way {
	const isNew = (way: Way) => isStillOpen(way, done);
	const age = (way: Way) => done[way]?.getTime() ?? 0;
	return (
		WAYS.find((way) => isNew(way) && (way !== 'listening' || listens)) ??
		WAYS.find(isNew) ??
		// Only what they say and write themselves shows that they can.
		(age('lesson') <= age('practice') ? 'lesson' : 'practice')
	);
}

/** So many ways, one after the other, as if each of them had been taken by then. */
export function nextWays(done: Done, listens: boolean, count: number, now = Date.now()): Way[] {
	const taken = { ...done };
	return Array.from({ length: count }, (_, index) => {
		const way = mainWay(taken, listens);
		taken[way] = new Date(now + index);
		return way;
	});
}

/** When each way was last taken in each of these units. */
async function listDone(courseId: string, units: string[]): Promise<Map<string, Done>> {
	const answers = db
		.select({ id: messages.id })
		.from(messages)
		.where(and(eq(messages.lessonId, lessons.id), eq(messages.author, 'learner')));
	const unread = db
		.select({ id: messages.id })
		.from(messages)
		.where(and(eq(messages.lessonId, lessons.id), gt(messages.id, lessons.reviewedUpTo)));
	/** They have ended it, or said enough before they left. A hello alone is no lesson. */
	const isTaken = or(
		and(isNotNull(lessons.reviewedUpTo), notExists(unread), exists(answers)),
		sql`(select count(*) from (${answers}) as said) >= ${LONG_TALK}`
	);
	const [learn, lesson, practice, listening, reading] = await Promise.all([
		db
			.select({ unit: guides.unit, at: guides.finishedAt })
			.from(guides)
			.where(and(eq(guides.courseId, courseId), inArray(guides.unit, units))),
		db
			.select({ unit: lessons.unit, at: max(lessons.createdAt) })
			.from(lessons)
			.where(and(eq(lessons.courseId, courseId), inArray(lessons.unit, units), isTaken))
			.groupBy(lessons.unit),
		db
			.select({ unit: rounds.unit, at: max(rounds.finishedAt) })
			.from(rounds)
			.where(and(eq(rounds.courseId, courseId), inArray(rounds.unit, units), isPractice))
			.groupBy(rounds.unit),
		db
			.select({ unit: clips.unit, at: max(rounds.finishedAt) })
			.from(rounds)
			.innerJoin(clips, eq(clips.id, rounds.clipId))
			.where(and(eq(clips.courseId, courseId), inArray(clips.unit, units)))
			.groupBy(clips.unit),
		db
			.select({ unit: texts.unit, at: max(texts.finishedAt) })
			.from(texts)
			.where(and(eq(texts.courseId, courseId), inArray(texts.unit, units)))
			.groupBy(texts.unit)
	]);
	const done = new Map(units.map((unit): [string, Done] => [unit, { ...NOTHING }]));
	for (const [way, taken] of Object.entries({ learn, lesson, practice, listening, reading }) as [Way, typeof lesson][])
		for (const { unit, at } of taken) done.get(unit ?? '')![way] = at;
	return done;
}

export const getDone = async (courseId: string, unit: string): Promise<Done> =>
	(await listDone(courseId, [unit])).get(unit)!;

/**
 * The steps of a topic, in their order. A lesson they are in the middle of is not behind them. `href`
 * leads to what there is of it already, so that nobody gets a second one before the first is over.
 */
function stepsOf(unit: string, done: Done, openLesson: string | null, begun: Begun[]) {
	const hrefOf = (way: Way) => {
		if (way === 'lesson' && openLesson) return `/lessons/${openLesson}`;
		// There is only one, and what was shown in it is worth another look.
		if (way === 'learn' && done.learn) return `/learn/${unit}`;
		return waitingFor(begun, unit, way);
	};
	return WAYS.map((way) => ({
		way,
		isDone: done[way] !== null && !(way === 'lesson' && openLesson),
		/** They have gone on without it. It is there for them, and nothing waits for it. */
		isLeftOut: way === 'learn' && !done.learn && hasGoneOn(done),
		href: hrefOf(way)
	}));
}
export type Steps = ReturnType<typeof stepsOf>;

/** The steps of each of these units. `begun` is what they have begun, for what there is already. */
export async function listSteps(courseId: string, units: string[], begun: Begun[] = []) {
	const [open, done] = await Promise.all([listOpenLessons(courseId), listDone(courseId, units)]);
	return new Map(
		units.map((unit) => {
			const openLesson = open.find((lesson) => lesson.unit === unit)?.id ?? null;
			return [unit, { steps: stepsOf(unit, done.get(unit)!, openLesson, begun) }];
		})
	);
}

/** Whether to offer listening. Not everybody can or wants to: some have read on without it, and never listened. */
async function listensTo(courseId: string) {
	const [heard, readOn] = await Promise.all([
		db.$count(
			rounds,
			and(eq(rounds.courseId, courseId), isNotNull(rounds.clipId), isNotNull(rounds.finishedAt))
		),
		db.$count(
			texts,
			and(eq(texts.courseId, courseId), isNotNull(texts.unit), isNotNull(texts.finishedAt))
		)
	]);
	return heard > 0 || readOn === 0;
}

export type Next = {
	main: Way;
	/** What to do after that, the first of it first. */
	after: Way[];
	/**
	 * Of the topic, in their order. Once all are behind them and something is still open, they go on
	 * talking and practising until it is shown.
	 */
	steps: Steps;
};

/** As many as Today has room for. */
const AHEAD = 3;
/**
 * What to press first in a unit. A lesson they are in the middle of goes before anything new, but one
 * they only looked into does not go before the phrases for it. The ways in `last`, which they come from or are offered already, go after all the others.
 */
export async function nextIn(
	courseId: string,
	unit: string,
	{ last = [], begun = [] }: { last?: Way[]; begun?: Begun[] } = {}
): Promise<Next> {
	const [open, done, listens] = await Promise.all([
		listOpenLessons(courseId),
		getDone(courseId, unit),
		listensTo(courseId)
	]);
	const lesson = open.find((lesson) => lesson.unit === unit);
	const steps = stepsOf(unit, done, lesson?.id ?? null, begun);
	const now = Date.now();
	const isWithin = lesson && (lesson.isAnswered || done.learn || hasGoneOn(done));
	const first: Way[] = isWithin && !last.includes('lesson') ? ['lesson'] : [];
	for (const way of [...last, ...first]) done[way] = new Date(now);
	const [main = 'lesson', ...after] = [...first, ...nextWays(done, listens, AHEAD, now + 1)];
	return { main, after: after.slice(0, AHEAD - 1), steps };
}

export type Step = {
	unit: string;
	way: Way;
	/** What there is of it already. */
	href: string | null;
	/** "8 exercises", if there is anything to count, and how long it takes them. */
	what: string;
	minutes: number;
	steps: Steps;
	/** What they have not shown yet, once all steps are behind them. */
	open: string | null;
	/** Only when what is over was not for this unit: the one it was for, if that is done, and this one. */
	turn: { done: string | null; next: string } | null;
};

/**
 * What to go on with in their unit when something is over: `just`, which was for the unit `of`. Null
 * for those without a unit.
 */
export async function nextStep(
	learner: Learner,
	just?: Way,
	of: string | null = null
): Promise<Step | null> {
	if (!learner.followPath) return null;
	const { unit, states, shown } = await getPath(learner);
	if (!unit) return null;
	const before = of === unit.id ? null : findUnit(of);
	const done = before && states.get(before.id) === 'done' ? before.title : null;
	// Another unit begins with its first step, whatever the last one ended with.
	const last = just && !before ? [just] : [];
	const begun = await listBegun(learner, clockIn('UTC'));
	const { main, steps } = await nextIn(learner.courseId, unit.id, { last, begun });
	// So that it is there when they press the button.
	if (main === 'learn') await ensureGuide(learner);
	const turn = of === unit.id ? null : { done, next: unit.title };
	const href = steps.find(({ way }) => way === main)?.href ?? null;
	const isOver = areBehind(steps);
	const open = (isOver && unit.can.map(toLearner).find((_, index) => !shown.includes(index))) || null;
	return { unit: unit.id, way: main, href, ...(await sizeOf(learner, main)), steps, open, turn };
}

/**
 * Has the guided lesson of the unit they are on written ahead, as it is the first thing there. Not for
 * those who have gone past it: they can still ask for it.
 */
export async function ensureGuide(learner: Learner) {
	if (!learner.followPath) return;
	const { unit } = await getPath(learner);
	if (!unit) return;
	const guide = await findGuide(learner.courseId, unit.id);
	if (guide && (guide.seen || hasJustFailed(guideJob(guide.id)) || (await stateOfGuide(guide)) !== 'missing')) return;
	const done = await getDone(learner.courseId, unit.id);
	if (done.learn || hasGoneOn(done)) return;
	if (claudeLimit.hit(learner.userId)) await askForGuide(learner, unit, true);
}

/** Fewer words than this are no reason to begin with them. */
const MANY_WORDS = 5;
/** After so many things on one day, nothing more is asked of them. */
const A_DAY = 3;
const AT_MOST = 3;

export type Day<One extends { isOver: boolean }> = {
	/** That are due. */
	words: number;
	/** They have gone over enough of them today, and the rest can wait. */
	hasReviewed: boolean;
	/** How many words there are to say again. */
	aloud: number;
	/** What they were in the middle of when they were last here, the latest first. `isOver`: its topic is. */
	begun: One[];
	/** What to do next in their topic, one after the other. */
	steps: Way[];
	/** The first of them is still to be done, and not only to be done again. */
	isOpen: boolean;
	/** Everything of their level is over. */
	isLevelOver: boolean;
	/** They have not been here for a week. */
	isAway: boolean;
	/** How many things they have finished today. */
	finished: number;
};

export type First<One> =
	| { is: 'words' }
	| { is: 'aloud' }
	| { is: 'begun'; one: One }
	| { is: 'step'; way: Way }
	| { is: 'level' }
	/** That was today. */
	| { is: 'enough' };

/**
 * What to do now, and up to two more things after it. The next step of their topic comes first, as it does
 * everywhere else in the app, and words right after it. Once all steps are behind them, words come first
 * while there are many of them, as they do not wait, and what they were in the middle of goes before anything new. Whoever has been
 * away goes on where they stopped, and not with a pile of words. Nobody is sent back first into a topic
 * that is over.
 */
export function firstOf<One extends { isOver: boolean }>(day: Day<One>): First<One>[] {
	const words = day.words && !day.hasReviewed ? [{ is: 'words' } as const] : [];
	const rest = day.words && day.hasReviewed ? [{ is: 'words' } as const] : [];
	const goOn = (isOver: boolean) =>
		day.begun.filter((one) => one.isOver === isOver).map((one) => ({ is: 'begun', one }) as const);
	if (day.finished >= A_DAY && !goOn(false).length)
		return words.length ? words : [{ is: 'enough' } as const, ...goOn(true)].slice(0, AT_MOST);
	const [next, ...later] = [
		...(day.isLevelOver ? [{ is: 'level' } as const] : []),
		...day.steps.map((way) => ({ is: 'step', way }) as const)
	];
	const others = [
		...goOn(false),
		...(next ? [next] : []),
		...goOn(true),
		...(day.aloud ? [{ is: 'aloud' } as const] : []),
		...later,
		...rest
	];
	const isPile = day.words >= MANY_WORDS && !day.isAway && !day.isOpen;
	return (isPile ? [...words, ...others] : [...others.slice(0, 1), ...words, ...others.slice(1)]).slice(0, AT_MOST);
}
