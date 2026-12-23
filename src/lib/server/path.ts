// Where a learner is on the path in path.ts. Every way of learning reports here what they have
// shown they can do, and asks here what comes next.
import { and, eq } from 'drizzle-orm';
import { findUnit, UNITS, unitsOf, type Unit } from '../path.ts';
import { db } from './db.ts';
import type { Learner } from './learner.ts';
import { canDos, courses, unitStates } from './schema.ts';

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

/** The only way in. A unit is done once everything in it is shown. */
export async function recordEvidence(courseId: string, evidence: Evidence[], now = Date.now()) {
	await db.transaction(async (tx) => {
		// One after the other, so that two devices do not count the same thing apart.
		await tx.select({ id: courses.id }).from(courses).where(eq(courses.id, courseId)).for('update');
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
export async function setUnitState(courseId: string, unit: string, state: UnitState | null) {
	if (!state) {
		await db.delete(unitStates).where(and(eq(unitStates.courseId, courseId), eq(unitStates.unit, unit)));
		return;
	}
	await db
		.insert(unitStates)
		.values({ courseId, unit, state })
		.onConflictDoUpdate({ target: [unitStates.courseId, unitStates.unit], set: { state, at: new Date() } });
}

/** The unit to go on with. Null for the first open one. */
export const chooseUnit = (courseId: string, unit: string | null) =>
	db.update(courses).set({ unit }).where(eq(courses.id, courseId));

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
	const open = unitsOf(level).filter(({ id }) => !states.has(id));
	const chosen = findUnit(course?.unit ?? null);
	const unit = (chosen && !states.has(chosen.id) ? chosen : open[0]) ?? null;
	const [due] = rows
		.filter((row) => row.due && row.due.getTime() <= now && row.unit !== unit?.id)
		.filter((row) => states.get(row.unit) !== 'skipped')
		.sort((a, b) => (a.due?.getTime() ?? 0) - (b.due?.getTime() ?? 0));
	const dueUnit = due && findUnit(due.unit);
	return {
		unit,
		shown: unit ? (progress.get(unit.id) ?? []) : [],
		next: open.filter(({ id }) => id !== unit?.id).slice(0, 3),
		due: due && dueUnit ? { unit: dueUnit, can: due.can } : null,
		states,
		progress
	} satisfies Path;
}

/** A unit as a prompt needs it. Its can-dos are numbered from 1. */
export const describeUnit = (unit: Unit, language: string, shown: number[] = []) =>
	[
		`${unit.title} (${unit.level})`,
		...unit.can.map((can, index) => `${index + 1}. ${can}${shown.includes(index) ? ' (they can already)' : ''}`),
		`Grammar it brings in: ${unit.grammar[language] ?? 'what the situation needs at this level'}`
	].join('\n');

/** Where the learner is, for a prompt. Empty when they would rather go their own way. */
export async function describePath(learner: Learner) {
	if (!learner.followPath) return '';
	const { unit, shown, next, due } = await getPath(learner);
	return [
		unit && `[The unit they are on]\n${describeUnit(unit, learner.learning.code, shown)}`,
		next.length > 0 && `[After it]\n${next.map(({ title }) => title).join(', ')}`,
		due && `[Worth coming back to]\n${due.unit.can[due.can]}`
	]
		.filter(Boolean)
		.join('\n\n');
}

export const unitsBefore = (unit: Unit) => UNITS.slice(0, UNITS.indexOf(unit));
