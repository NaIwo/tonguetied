// Where a learner is on the path in path.ts. Every way of learning reports here what they have
// shown they can do, and asks here what comes next.
import { and, desc, eq, exists, gt, isNotNull, isNull, max, ne, or } from 'drizzle-orm';
import type { Level } from '../levels.ts';
import { findUnit, UNITS, unitsOf, type Unit } from '../path.ts';
import { db } from './db.ts';
import type { Learner } from './learner.ts';
import {
	canDos,
	clips,
	courses,
	lessons,
	messages,
	rounds,
	texts,
	unitStates,
	users
} from './schema.ts';

export type UnitState = (typeof unitStates.$inferSelect)['state'];
type CanDo = typeof canDos.$inferSelect;

/** How much it says about somebody that they got it right. */
export const STRENGTH = { produced: 1, understood: 0.6, picked: 0.4 } as const;
export type Evidence = {
	unit: string;
	/** The place in `can` of the unit. */
	can: number;
	how: keyof typeof STRENGTH;
	right: boolean;
	helped?: boolean;
};

const ENOUGH = 2;
const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;
/** What is done again within this time counts as the same occasion. */
const APART = HOUR / 3;
/** In days. */
const FIRST_PAUSE = 3;
const LONGEST_PAUSE = 90;

/** Seen right often enough, more than once, and at least once in their own words. */
export const isShown = ({ score, occasions, produced }: Pick<CanDo, 'score' | 'occasions' | 'produced'>) =>
	score >= ENOUGH && occasions > 1 && produced;

/** When to come back to it: later every time it goes well, tomorrow when it does not. */
function comeBack(before: CanDo | undefined, right: boolean, now: number) {
	if (!right) return { pause: 0, due: new Date(now + DAY) };
	// Doing it early says little about how long it will last.
	if (before?.due && before.pause && before.due.getTime() > now)
		return { pause: before.pause, due: before.due };
	const pause = Math.min(before?.pause ? before.pause * 3 : FIRST_PAUSE, LONGEST_PAUSE);
	return { pause, due: new Date(now + pause * DAY) };
}

/** The open units in the order to go through them: from the chosen one on, then those before it. */
function openUnits(level: Level, chosen: string | null, isOver: (id: string) => boolean) {
	const units = unitsOf(level);
	const start = Math.max(0, units.findIndex(({ id }) => id === chosen));
	const elsewhere = findUnit(chosen);
	return [
		...(elsewhere && elsewhere.level !== level ? [elsewhere] : []),
		...units.slice(start),
		...units.slice(0, start)
	].filter(({ id }) => !isOver(id));
}

/** What Claude has thought of ahead, made again when it is needed. */
const NOTHING_PREPARED = { opening: null, topics: null, textIdeas: null };

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Changes something about the path. What was prepared for one unit is of no use for the next. */
const change = (courseId: string, work: (tx: Transaction) => Promise<unknown>) =>
	db.transaction(async (tx) => {
		const current = async () => {
			// One after the other, so that two devices do not count the same thing apart.
			const [course] = await tx
				.select({ level: courses.level, unit: courses.unit })
				.from(courses)
				.where(eq(courses.id, courseId))
				.for('update');
			const over = await tx
				.select({ unit: unitStates.unit })
				.from(unitStates)
				.where(eq(unitStates.courseId, courseId));
			const isOver = (id: string) => over.some(({ unit }) => unit === id);
			return course && openUnits(course.level, course.unit, isOver)[0];
		};
		const before = await current();
		await work(tx);
		if ((await current()) !== before)
			await tx.update(courses).set(NOTHING_PREPARED).where(eq(courses.id, courseId));
	});

/** The only way in. A unit is done once everything in it is shown. */
export async function recordEvidence(courseId: string, evidence: Evidence[], now = Date.now()) {
	await change(courseId, async (tx) => {
		for (const { unit: id, can, how, right, helped } of evidence) {
			const unit = findUnit(id);
			if (!unit?.can[can]) continue;
			const rows = await tx
				.select()
				.from(canDos)
				.where(and(eq(canDos.courseId, courseId), eq(canDos.unit, id)));
			const before = rows.find((row) => row.can === can);
			const strength = STRENGTH[how] * (helped ? 0.5 : 1);
			const score = Math.max(0, (before?.score ?? 0) + (right ? strength : -strength / 2));
			const isApart = !before || now - before.updatedAt.getTime() > APART;
			const after = {
				score: Math.min(score, 2 * ENOUGH),
				occasions: (before?.occasions ?? 0) + (right && isApart ? 1 : 0),
				produced: (before?.produced ?? false) || (right && how === 'produced' && !helped),
				updatedAt: new Date(now)
			};
			const next = isShown(after) || before?.due ? comeBack(before, right, now) : { pause: 0, due: null };
			await tx
				.insert(canDos)
				.values({ courseId, unit: id, can, ...after, ...next })
				.onConflictDoUpdate({
					target: [canDos.courseId, canDos.unit, canDos.can],
					set: { ...after, ...next }
				});
			const shown = new Set(rows.filter(isShown).map((row) => row.can));
			if (isShown(after)) shown.add(can);
			if (shown.size === unit.can.length)
				await tx.insert(unitStates).values({ courseId, unit: id, state: 'done' }).onConflictDoNothing();
		}
	});
}

/** Null opens the unit again. */
export const setUnitState = (courseId: string, unit: string, state: UnitState | null) =>
	change(courseId, (tx) =>
		state
			? tx
					.insert(unitStates)
					.values({ courseId, unit, state })
					.onConflictDoUpdate({
						target: [unitStates.courseId, unitStates.unit],
						set: { state, at: new Date() }
					})
			: tx.delete(unitStates).where(stateOf(courseId, unit))
	);

/** The unit to go on from, even if it was over. */
export const chooseUnit = (courseId: string, unit: string) =>
	change(courseId, async (tx) => {
		await tx.delete(unitStates).where(stateOf(courseId, unit));
		await tx.update(courses).set({ unit }).where(eq(courses.id, courseId));
	});

/** Whether the path decides what comes next, in every language they learn. */
export const setFollowPath = (userId: string, followPath: boolean) =>
	db.transaction(async (tx) => {
		await tx.update(users).set({ followPath }).where(eq(users.id, userId));
		await tx.update(courses).set(NOTHING_PREPARED).where(eq(courses.userId, userId));
	});

const stateOf = (courseId: string, unit: string) =>
	and(eq(unitStates.courseId, courseId), eq(unitStates.unit, unit));

export type Path = {
	/** Null when everything of the level is over. */
	unit: Unit | null;
	/** What of it is shown already, by place. */
	shown: number[];
	/** Open units after it, for something else. */
	next: Unit[];
	/** Something from before that is worth coming back to. */
	due: { unit: Unit; can: number } | null;
	states: Map<string, UnitState>;
	/** By unit, the places of what is shown. */
	progress: Map<string, number[]>;
};

export async function getPath({ courseId, level }: Pick<Learner, 'courseId' | 'level'>, now = Date.now()) {
	const [[course], rows, over] = await Promise.all([
		db.select({ unit: courses.unit }).from(courses).where(eq(courses.id, courseId)),
		db.select().from(canDos).where(eq(canDos.courseId, courseId)),
		db.select().from(unitStates).where(eq(unitStates.courseId, courseId))
	]);
	const states = new Map(over.map(({ unit, state }) => [unit, state]));
	const progress = new Map<string, number[]>();
	for (const row of rows.filter(isShown))
		progress.set(row.unit, [...(progress.get(row.unit) ?? []), row.can]);
	const [unit = null, ...next] = openUnits(level, course?.unit ?? null, (id) => states.has(id));
	const [due] = rows
		.filter((row) => row.due && row.due.getTime() <= now && row.unit !== unit?.id)
		.filter((row) => states.get(row.unit) !== 'skipped')
		.sort((a, b) => (a.due?.getTime() ?? 0) - (b.due?.getTime() ?? 0));
	const dueUnit = due && findUnit(due.unit);
	return {
		unit,
		shown: unit ? (progress.get(unit.id) ?? []) : [],
		next: next.slice(0, 3),
		due: due && dueUnit ? { unit: dueUnit, can: due.can } : null,
		states,
		progress
	} satisfies Path;
}

/** Numbered from 1. */
export const listCanDos = (unit: Unit, shown: number[] = []) =>
	unit.can
		.map((can, index) => `${index + 1}. ${can}${shown.includes(index) ? ' (they can already)' : ''}`)
		.join('\n');

/** A unit as a prompt needs it. */
export const describeUnit = (unit: Unit, language: string, shown: number[] = []) =>
	[
		`${unit.title} (${unit.level})`,
		listCanDos(unit, shown),
		`Grammar it brings in: ${unit.grammar[language] ?? 'what the situation needs at this level'}`
	].join('\n');

/**
 * How much the path decides about ideas: nothing, the first ones, or, as long as a beginner has
 * not shown anything yet, all of them.
 */
export type Guidance = 'none' | 'some' | 'all';

/** Where the learner is, for a prompt. Empty when they would rather go their own way. */
export async function pathFor(learner: Learner) {
	if (!learner.followPath) return { unit: null, guidance: 'none' as Guidance, text: '' };
	const { unit, shown, next, due, states, progress } = await getPath(learner);
	const isNew = learner.level === 'A1' && !states.size && !progress.size;
	const guidance: Guidance = !unit ? 'none' : isNew ? 'all' : 'some';
	const text = [
		unit && `[The unit they are on]\n${describeUnit(unit, learner.learning.code, shown)}`,
		next.length > 0 && `[After it]\n${next.map(({ title }) => title).join(', ')}`,
		due && `[Worth coming back to]\n${due.unit.can[due.can]}`
	]
		.filter(Boolean)
		.join('\n\n');
	return { unit, guidance, text };
}

export const describePath = async (learner: Learner) => (await pathFor(learner)).text;

/** Whether what was written for a unit still fits, as they may have gone on in the meantime. */
export const isStillOn = async (learner: Learner, unit: Unit | null) =>
	(await pathFor(learner)).unit?.id === unit?.id;

export const unitsBefore = (unit: Unit) => UNITS.slice(0, UNITS.indexOf(unit));

/** The ways into a unit, in the order in which they build on each other. */
const WAYS = ['lesson', 'practice', 'listening', 'reading'] as const;
export type Way = (typeof WAYS)[number];
type Done = Record<Way, Date | null>;

/** What to do next in a unit: first what is new, then talking and practising in turns. */
export function nextWays(done: Done): Way[] {
	const age = (way: Way) => done[way]?.getTime() ?? 0;
	const ways = [...WAYS].sort((a, b) => age(a) - age(b));
	if (!WAYS.every((way) => done[way])) return ways;
	// Only what they say and write themselves shows that they can.
	const main = age('lesson') <= age('practice') ? 'lesson' : 'practice';
	return [main, ...ways.filter((way) => way !== main)];
}

/** When each way into a unit was last taken, and the lesson that is not finished yet. */
export async function getWork(courseId: string, unit: string) {
	const [talks, [practice], [listening], [reading]] = await Promise.all([
		db
			.select({
				id: lessons.id,
				at: lessons.createdAt,
				isOpen: exists(
					db
						.select({ id: messages.id })
						.from(messages)
						.where(
							and(
								eq(messages.lessonId, lessons.id),
								eq(messages.author, 'learner'),
								or(isNull(lessons.reviewedUpTo), gt(messages.id, lessons.reviewedUpTo))
							)
						)
				).mapWith(Boolean)
			})
			.from(lessons)
			.where(and(eq(lessons.courseId, courseId), eq(lessons.unit, unit)))
			.orderBy(desc(lessons.id))
			.limit(1),
		db
			.select({ at: max(rounds.finishedAt) })
			.from(rounds)
			.where(and(eq(rounds.courseId, courseId), eq(rounds.unit, unit), isNull(rounds.clipId))),
		db
			.select({ at: max(rounds.finishedAt) })
			.from(rounds)
			.innerJoin(clips, eq(clips.id, rounds.clipId))
			.where(and(eq(clips.courseId, courseId), eq(clips.unit, unit), isNotNull(rounds.finishedAt))),
		db
			.select({ at: max(texts.createdAt) })
			.from(texts)
			.where(and(eq(texts.courseId, courseId), eq(texts.unit, unit), ne(texts.title, '')))
	]);
	const [lesson] = talks;
	return {
		done: {
			lesson: lesson?.at ?? null,
			practice: practice?.at ?? null,
			listening: listening?.at ?? null,
			reading: reading?.at ?? null
		} satisfies Done,
		openLesson: lesson?.isOpen ? lesson.id : null
	};
}
