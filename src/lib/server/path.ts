// Where a learner is on the path in path.ts. Every way of learning reports here what they have
// shown they can do, and asks here what comes next.
import { and, desc, eq, isNotNull, isNull, ne, notExists, sql } from 'drizzle-orm';
import type { Level } from '../levels.ts';
import { findUnit, unitsOf, type Unit } from '../path.ts';
import { describeKnown, type Known } from './beginner.ts';
import { db } from './db.ts';
import type { Learner } from './learner.ts';
import { forgetGuides } from './learn/store.ts';
import { listTaught } from './learn/taught.ts';
import { asides, canDos, clips, courses, lessons, messages, rounds, texts, unitStates, users } from './schema.ts';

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
	/** It was called wrong at first, which is taken back. */
	wasWrong?: boolean;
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
const NOTHING_PREPARED = { opening: null, topics: null };

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Changes something about the path. What was prepared for one unit is of no use for the next, unless
 * they go their own way anyway.
 */
const change = (courseId: string, work: (tx: Transaction) => Promise<unknown>) =>
	db.transaction(async (tx) => {
		const current = async () => {
			// One after the other, so that two devices do not count the same thing apart.
			const [course] = await tx
				.select({ level: courses.level, unit: courses.unit, isFollowed: users.followPath })
				.from(courses)
				.innerJoin(users, eq(users.id, courses.userId))
				.where(eq(courses.id, courseId))
				.for('update', { of: courses });
			if (!course?.isFollowed) return null;
			const over = await tx
				.select({ unit: unitStates.unit })
				.from(unitStates)
				.where(eq(unitStates.courseId, courseId));
			const isOver = (id: string) => over.some(({ unit }) => unit === id);
			return openUnits(course.level, course.unit, isOver)[0];
		};
		const before = await current();
		await work(tx);
		if ((await current()) !== before)
			await tx.update(courses).set(NOTHING_PREPARED).where(eq(courses.id, courseId));
	});

/**
 * The only way in. A unit is done once everything in it is shown. `now` is when they did it, which
 * may be a while ago.
 */
export async function recordEvidence(courseId: string, evidence: Evidence[], now = Date.now()) {
	await change(courseId, async (tx) => {
		for (const { unit: id, can, how: did, right, helped, wasWrong } of evidence) {
			const unit = findUnit(id);
			if (!unit?.can[can]) continue;
			// Where understanding is the point, there is nothing more to it.
			const how = did === 'understood' && unit.understanding?.includes(can) ? 'produced' : did;
			const rows = await tx
				.select()
				.from(canDos)
				.where(and(eq(canDos.courseId, courseId), eq(canDos.unit, id)));
			const before = rows.find((row) => row.can === can);
			const strength = STRENGTH[how] * (helped ? 0.5 : 1);
			const had = before?.score ?? 0;
			// With nothing left, nobody knows how much there was to lose.
			const lost = wasWrong && had ? strength / 2 : 0;
			const score = Math.max(0, had + (right ? strength + lost : -strength / 2));
			const countedAt = before?.occasions ? before.countedAt.getTime() : null;
			const counts = right && (countedAt === null || Math.abs(now - countedAt) > APART);
			const after = {
				score: Math.min(score, 2 * ENOUGH),
				occasions: (before?.occasions ?? 0) + (counts ? 1 : 0),
				produced: (before?.produced ?? false) || (right && how === 'produced' && !helped),
				countedAt: new Date(counts ? Math.max(now, countedAt ?? 0) : (countedAt ?? now))
			};
			const next = isShown(after) || before?.due ? comeBack(before, right, now) : { pause: 0, due: null };
			await tx
				.insert(canDos)
				.values({ courseId, unit: id, can, ...after, ...next })
				.onConflictDoUpdate({
					target: [canDos.courseId, canDos.unit, canDos.can],
					set: { ...after, ...next }
				});
			const others = rows.filter((row) => row.can !== can && isShown(row));
			if (isShown(after) && others.length === unit.can.length - 1)
				await tx
					.insert(unitStates)
					.values({ courseId, unit: id, state: 'done' })
					.onConflictDoUpdate({
						target: [unitStates.courseId, unitStates.unit],
						// They had left it out, or said that they know it.
						set: { state: 'done', at: new Date() },
						setWhere: ne(unitStates.state, 'done')
					});
		}
	});
}

/** Closes units. `reopenUnits` and `chooseUnit` open them again. */
export const setUnitState = (courseId: string, units: string | string[], state: UnitState) =>
	change(courseId, (tx) =>
		tx
			.insert(unitStates)
			.values([units].flat().map((unit) => ({ courseId, unit, state })))
			.onConflictDoUpdate({
				target: [unitStates.courseId, unitStates.unit],
				set: { state, at: new Date() },
				// From a page that was left open.
				setWhere: ne(unitStates.state, 'done')
			})
	);

/** Takes back that they know it or leave it out. What they have shown all of stays done. */
async function open(tx: Transaction, courseId: string, { id: unit, can }: Unit) {
	const theirs = and(eq(canDos.courseId, courseId), eq(canDos.unit, unit));
	const shown = (await tx.select().from(canDos).where(theirs)).filter(isShown);
	const state = and(eq(unitStates.courseId, courseId), eq(unitStates.unit, unit));
	if (shown.length === can.length) await tx.update(unitStates).set({ state: 'done' }).where(state);
	else await tx.delete(unitStates).where(and(state, ne(unitStates.state, 'done')));
}

export const reopenUnits = (courseId: string, units: Unit[]) =>
	change(courseId, async (tx) => {
		for (const unit of units) await open(tx, courseId, unit);
	});

/** The unit to go on from. One that is done stays so, and the next one after it comes up. */
export const chooseUnit = (courseId: string, unit: Unit) =>
	change(courseId, async (tx) => {
		await open(tx, courseId, unit);
		await tx.update(courses).set({ unit: unit.id }).where(eq(courses.id, courseId));
	});

/**
 * Back to the first unit of their level, with nothing shown. What they made for a unit stays theirs and
 * keeps its name, but is of no unit any more: otherwise it would count as done there already.
 */
export const startPathAgain = (courseId: string) =>
	db.transaction(async (tx) => {
		// First, so that whatever is being counted right now comes before it.
		await tx
			.update(courses)
			.set({ unit: null, pathBegunAt: sql`now()`, ...NOTHING_PREPARED })
			.where(eq(courses.id, courseId));
		await tx.delete(canDos).where(eq(canDos.courseId, courseId));
		await tx.delete(unitStates).where(eq(unitStates.courseId, courseId));
		await forgetGuides(tx, courseId);

		const ofUnit = and(eq(lessons.courseId, courseId), isNotNull(lessons.unit));
		const answers = tx
			.select({ id: messages.id })
			.from(messages)
			.where(and(eq(messages.lessonId, lessons.id), eq(messages.author, 'learner')));
		const questions = tx.select({ id: asides.id }).from(asides).where(eq(asides.lessonId, lessons.id));
		// Nobody has said anything there but the teacher.
		await tx.delete(lessons).where(and(ofUnit, notExists(answers), notExists(questions)));
		const isOfRounds = and(eq(rounds.courseId, courseId), isNotNull(rounds.unit), isNull(rounds.guideId));
		const units = [
			...(await tx.selectDistinct({ unit: lessons.unit }).from(lessons).where(ofUnit)),
			...(await tx.selectDistinct({ unit: rounds.unit }).from(rounds).where(isOfRounds))
		];
		for (const id of new Set(units.map(({ unit }) => unit ?? ''))) {
			const title = findUnit(id)?.title ?? '';
			await tx
				.update(lessons)
				.set({ unit: null, title: sql`coalesce(${lessons.title}, nullif(${title}, ''))` })
				.where(and(ofUnit, eq(lessons.unit, id)));
			await tx
				.update(rounds)
				.set({ unit: null, about: sql`case when ${rounds.about} = '' then ${title} else ${rounds.about} end` })
				.where(and(isOfRounds, eq(rounds.unit, id)));
		}
		await tx.update(texts).set({ unit: null }).where(eq(texts.courseId, courseId));
		await tx.update(clips).set({ unit: null }).where(eq(clips.courseId, courseId));
	});

/** Whether the path decides what comes next, in every language they learn. */
export const setFollowPath = (userId: string, followPath: boolean) =>
	db.transaction(async (tx) => {
		const [changed] = await tx
			.update(users)
			.set({ followPath })
			.where(and(eq(users.id, userId), ne(users.followPath, followPath)))
			.returning({ id: users.id });
		if (!changed) return;
		await tx.update(courses).set(NOTHING_PREPARED).where(eq(courses.userId, userId));
	});

export type Path = {
	/** Null when everything of the level is over. */
	unit: Unit | null;
	/** What of it is shown already, by place. */
	shown: number[];
	/** What of it has gone well, but not often enough yet. */
	begun: number[];
	/** Open units after it, for something else. */
	next: Unit[];
	/** Something from before that is worth coming back to. */
	due: { unit: Unit; can: number } | null;
	states: Map<string, UnitState>;
	/** By unit, the places of what is shown. */
	progress: Map<string, number[]>;
	/** By unit, the places of what has gone well before. */
	begunIn: Map<string, number[]>;
};

/** The topic they have finished last. */
export async function lastDone(courseId: string) {
	const [last] = await db
		.select({ unit: unitStates.unit })
		.from(unitStates)
		.where(and(eq(unitStates.courseId, courseId), eq(unitStates.state, 'done')))
		.orderBy(desc(unitStates.at))
		.limit(1);
	return last?.unit ?? null;
}

export const stateOf = (
	can: number,
	shown: number[] = [],
	begun: number[] = []
): 'shown' | 'begun' | 'open' =>
	shown.includes(can) ? 'shown' : begun.includes(can) ? 'begun' : 'open';

export async function getPath({ courseId, level }: Pick<Learner, 'courseId' | 'level'>, now = Date.now()) {
	const [[course], rows, over] = await Promise.all([
		db.select({ unit: courses.unit }).from(courses).where(eq(courses.id, courseId)),
		db.select().from(canDos).where(eq(canDos.courseId, courseId)),
		db.select().from(unitStates).where(eq(unitStates.courseId, courseId))
	]);
	const states = new Map(over.map(({ unit, state }) => [unit, state]));
	const placesOf = (some: CanDo[]) => {
		const places = new Map<string, number[]>();
		for (const { unit, can } of some) places.set(unit, [...(places.get(unit) ?? []), can]);
		return places;
	};
	const isDone = ({ unit }: CanDo) => states.get(unit) === 'done';
	const progress = placesOf(rows.filter((row) => isShown(row) && !isDone(row)));
	// What is done stays shown. A mistake only brings it back sooner.
	for (const { unit, state } of over)
		if (state === 'done') progress.set(unit, findUnit(unit)?.can.map((_, can) => can) ?? []);
	const begunIn = placesOf(rows.filter((row) => row.occasions && row.score && !isShown(row) && !isDone(row)));
	const [unit = null, ...next] = openUnits(level, course?.unit ?? null, (id) => states.has(id));
	const [due] = rows
		.filter((row) => row.due && row.due.getTime() <= now && row.unit !== unit?.id)
		.filter((row) => states.get(row.unit) !== 'skipped')
		// Most ways of learning could do nothing for it. Words that are hard to say come back by themselves.
		.filter((row) => !findUnit(row.unit)?.aloud?.includes(row.can))
		.sort((a, b) => (a.due?.getTime() ?? 0) - (b.due?.getTime() ?? 0));
	const dueUnit = due && findUnit(due.unit);
	return {
		unit,
		shown: unit ? (progress.get(unit.id) ?? []) : [],
		begun: unit ? (begunIn.get(unit.id) ?? []) : [],
		next: next.slice(0, 3),
		due: due && dueUnit ? { unit: dueUnit, can: due.can } : null,
		states,
		progress,
		begunIn
	} satisfies Path;
}

/** The unit something new is for: the one that was asked for, or where they are. */
export async function unitFor(learner: Learner, asked = '') {
	const unit = findUnit(asked);
	return unit || !learner.followPath ? unit : (await getPath(learner)).unit;
}

/**
 * What somebody at A1 can know: the topics before the one they are on, that one and what else they say
 * they know. Whatever is written for them stays within it. `unit` is what it is about, if that is another
 * one. Null for those past A1 or without the path, as nobody knows it of them.
 */
export async function knownSoFar(learner: Learner, unit: Unit | null = null): Promise<Known | null> {
	if (learner.level !== 'A1' || !learner.followPath) return null;
	const { unit: current, states } = await getPath(learner);
	const units = unitsOf('A1');
	// Where they are may be a unit of another level, or behind the last one.
	const at = units.findIndex(({ id }) => id === current?.id);
	const behind = units.filter(({ id }, index) =>
		states.has(id) ? states.get(id) !== 'skipped' : at < 0 || index < at
	);
	// Something about another topic comes on top of the one they are on.
	if (unit && at >= 0 && unit.id !== current?.id && !behind.includes(units[at]!)) behind.push(units[at]!);
	return describeKnown(behind, unit ?? current, learner.learning.code, await listTaught(learner.courseId));
}

/** Numbered from 1. */
export const listCanDos = (unit: Unit, shown: number[] = []) =>
	unit.can
		.map((can, index) => {
			const isAloud = unit.aloud?.includes(index);
			const notes = [isAloud && 'aloud', shown.includes(index) && 'they can already'].filter(Boolean);
			return `${index + 1}. ${can}${notes.map((note) => ` (${note})`).join('')}`;
		})
		.join('\n');

/** A unit as a prompt needs it. */
export function describeUnit(unit: Unit, language: string, shown: number[] = []) {
	const grammarOf = ({ grammar }: Unit) => grammar?.[language] ?? 'what the situation needs at this level';
	const sounds = unit.sounds?.[language];
	const brings = unit.reviews
		? [
				'It ends a chapter and brings in nothing new. It is one task in which this comes together:',
				...unit.reviews.map((one) => `- ${one.title}: ${grammarOf(one)}`)
			]
		: [
				`Words it brings in: ${unit.words}`,
				`Grammar it brings in: ${grammarOf(unit)}`,
				...(sounds ? [`Sounds it is about: ${sounds}`] : [])
			];
	return [`${unit.title} (${unit.level})`, listCanDos(unit, shown), ...brings].join('\n');
}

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

/** Whether what was written for a unit still fits, as they may have gone on in the meantime. */
export const isStillOn = async (learner: Learner, unit: Unit | null) =>
	(await pathFor(learner)).unit?.id === unit?.id;
