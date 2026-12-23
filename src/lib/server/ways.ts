// The ways into a unit of the path: what somebody has done in it, and what to do next.
import { and, eq, exists, isNotNull, isNull, max } from 'drizzle-orm';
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

/** What to do next: first what is new, then talking and practising in turns. */
export function mainWay(done: Done, listens: boolean): Way {
	const isNew = (way: Way) => !done[way] && (way !== 'listening' || listens);
	const age = (way: Way) => done[way]?.getTime() ?? 0;
	// Only what they say and write themselves shows that they can.
	return WAYS.find(isNew) ?? (age('lesson') <= age('practice') ? 'lesson' : 'practice');
}

/** When each way was last taken in a unit. */
export async function getDone(courseId: string, unit: string): Promise<Done> {
	const answers = db
		.select({ id: messages.id })
		.from(messages)
		.where(and(eq(messages.lessonId, lessons.id), eq(messages.author, 'learner')));
	const [[lesson], [practice], [listening], [reading]] = await Promise.all([
		db
			.select({ at: max(lessons.createdAt) })
			.from(lessons)
			.where(and(eq(lessons.courseId, courseId), eq(lessons.unit, unit), exists(answers))),
		db
			.select({ at: max(rounds.finishedAt) })
			.from(rounds)
			.where(and(eq(rounds.courseId, courseId), eq(rounds.unit, unit), isNull(rounds.clipId))),
		db
			.select({ at: max(rounds.finishedAt) })
			.from(rounds)
			.innerJoin(clips, eq(clips.id, rounds.clipId))
			.where(and(eq(clips.courseId, courseId), eq(clips.unit, unit))),
		db
			.select({ at: max(texts.finishedAt) })
			.from(texts)
			.where(and(eq(texts.courseId, courseId), eq(texts.unit, unit)))
	]);
	return {
		lesson: lesson?.at ?? null,
		practice: practice?.at ?? null,
		listening: listening?.at ?? null,
		reading: reading?.at ?? null
	};
}

/** Whether they have ever listened to anything. Not everybody can or wants to. */
async function hasListened(courseId: string) {
	const heard = await db
		.select({ id: rounds.id })
		.from(rounds)
		.where(
			and(eq(rounds.courseId, courseId), isNotNull(rounds.clipId), isNotNull(rounds.finishedAt))
		)
		.limit(1);
	return heard.length > 0;
}

export type Next = { main: Way; openLesson: string | null };

/**
 * What to press first in a unit. A lesson they are in the middle of goes before anything new. The
 * ways in `last`, which they come from or are offered already, go after all the others.
 */
export async function nextIn(courseId: string, unit: string, last: Way[] = []): Promise<Next> {
	const [open, done, listens] = await Promise.all([
		listOpenLessons(courseId),
		getDone(courseId, unit),
		hasListened(courseId)
	]);
	const openLesson = open.find((lesson) => lesson.unit === unit)?.id ?? null;
	if (openLesson && !last.includes('lesson')) return { main: 'lesson', openLesson };
	const now = new Date();
	for (const way of last) done[way] = now;
	return { main: mainWay(done, listens), openLesson };
}

export type Step = {
	unit: string;
	way: Way;
	openLesson: string | null;
	/** Only when it belongs to another unit than what is over: that one, if it is done, and this one. */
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
	const { main, openLesson } = await nextIn(learner.courseId, unit.id, just && [just]);
	return { unit: unit.id, way: main, openLesson, turn: before && { done, next: unit.title } };
}
