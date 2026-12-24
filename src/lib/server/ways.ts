// The ways into a unit of the path: what somebody has done in it, and what to do next.
import { and, eq, exists, inArray, isNotNull, isNull, max } from 'drizzle-orm';
import { findUnit } from '../path.ts';
import { db } from './db.ts';
import type { Learner } from './learner.ts';
import { getPath } from './path.ts';
import { clips, lessons, messages, rounds, texts } from './schema.ts';
import { listOpenLessons } from './teacher/teacher.ts';

/** In the order in which they build on each other. */
const WAYS = ['lesson', 'practice', 'listening', 'reading'] as const;
export type Way = (typeof WAYS)[number];
export type Done = Record<Way, Date | null>;
const NOTHING: Done = { lesson: null, practice: null, listening: null, reading: null };

/** What to do next: first what is new, then talking and practising in turns. */
export function mainWay(done: Done, listens: boolean): Way {
	const isNew = (way: Way) => !done[way] && (way !== 'listening' || listens);
	const age = (way: Way) => done[way]?.getTime() ?? 0;
	// Only what they say and write themselves shows that they can.
	return WAYS.find(isNew) ?? (age('lesson') <= age('practice') ? 'lesson' : 'practice');
}

/** When each way was last taken in each of these units. */
async function listDone(courseId: string, units: string[]): Promise<Map<string, Done>> {
	const answers = db
		.select({ id: messages.id })
		.from(messages)
		.where(and(eq(messages.lessonId, lessons.id), eq(messages.author, 'learner')));
	const [lesson, practice, listening, reading] = await Promise.all([
		db
			.select({ unit: lessons.unit, at: max(lessons.createdAt) })
			.from(lessons)
			.where(and(eq(lessons.courseId, courseId), inArray(lessons.unit, units), exists(answers)))
			.groupBy(lessons.unit),
		db
			.select({ unit: rounds.unit, at: max(rounds.finishedAt) })
			.from(rounds)
			.where(and(eq(rounds.courseId, courseId), inArray(rounds.unit, units), isNull(rounds.clipId)))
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
	for (const [way, taken] of Object.entries({ lesson, practice, listening, reading }) as [Way, typeof lesson][])
		for (const { unit, at } of taken) done.get(unit ?? '')![way] = at;
	return done;
}

export const getDone = async (courseId: string, unit: string): Promise<Done> =>
	(await listDone(courseId, [unit])).get(unit)!;

/** The steps of a topic, in their order. A lesson they are in the middle of is not behind them. */
const stepsOf = (done: Done, isInLesson: boolean) =>
	WAYS.map((way) => ({ way, isDone: done[way] !== null && !(way === 'lesson' && isInLesson) }));
export type Steps = ReturnType<typeof stepsOf>;

/** The steps of each of these units, and the lesson they are in the middle of there. */
export async function listSteps(courseId: string, units: string[]) {
	const [open, done] = await Promise.all([listOpenLessons(courseId), listDone(courseId, units)]);
	return new Map(
		units.map((unit) => {
			const openLesson = open.find((lesson) => lesson.unit === unit)?.id ?? null;
			return [unit, { openLesson, steps: stepsOf(done.get(unit)!, openLesson !== null) }];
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
	openLesson: string | null;
	/**
	 * Of the topic, in their order. Once all are behind them and something is still open, they go on
	 * talking and practising until it is shown.
	 */
	steps: Steps;
};

/**
 * What to press first in a unit. A lesson they are in the middle of goes before anything new. The
 * ways in `last`, which they come from or are offered already, go after all the others.
 */
export async function nextIn(courseId: string, unit: string, last: Way[] = []): Promise<Next> {
	const [open, done, listens] = await Promise.all([
		listOpenLessons(courseId),
		getDone(courseId, unit),
		listensTo(courseId)
	]);
	const openLesson = open.find((lesson) => lesson.unit === unit)?.id ?? null;
	const steps = stepsOf(done, openLesson !== null);
	if (openLesson && !last.includes('lesson')) return { main: 'lesson', openLesson, steps };
	const now = new Date();
	for (const way of last) done[way] = now;
	return { main: mainWay(done, listens), openLesson, steps };
}

export type Step = {
	unit: string;
	way: Way;
	openLesson: string | null;
	steps: Steps;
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
	const { unit, states } = await getPath(learner);
	if (!unit) return null;
	const before = of === unit.id ? null : findUnit(of);
	const done = before && states.get(before.id) === 'done' ? before.title : null;
	// Another unit begins with its first step, whatever the last one ended with.
	const { main, openLesson, steps } = await nextIn(learner.courseId, unit.id, just && !before ? [just] : []);
	const turn = of === unit.id ? null : { done, next: unit.title };
	return { unit: unit.id, way: main, openLesson, steps, turn };
}
