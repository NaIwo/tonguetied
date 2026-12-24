// The guided lessons of a course: one for each unit they have come to. Its questions are a round of
// exercises like any other, see practice/rounds.ts.
import { and, asc, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import type { AnswerMode, Exercise } from '../../exercises/types.ts';
import { placeIn, type GuidePart } from '../../learn.ts';
import { db } from '../db.ts';
import { currentJob } from '../jobs.ts';
import { exercisesOf, readRound, type Round, type Shown } from '../practice/rounds.ts';
import { exercises, guides, rounds } from '../schema.ts';
import { failureOf, findWork, workJob } from '../works.ts';

export type Guide = typeof guides.$inferSelect;
type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export const guideJob = (guideId: string) => workJob('guide', guideId);

export async function findGuide(courseId: string, unit: string): Promise<Guide | null> {
	const [guide] = await db
		.select()
		.from(guides)
		.where(and(eq(guides.courseId, courseId), eq(guides.unit, unit)));
	return guide ?? null;
}

/** With a round for its questions. Null if there is one already. */
export const addGuide = (courseId: string, unit: string, mode: AnswerMode): Promise<Guide | null> =>
	db.transaction(async (tx) => {
		const [guide] = await tx.insert(guides).values({ courseId, unit }).onConflictDoNothing().returning();
		if (guide) await tx.insert(rounds).values({ courseId, unit, mode, guideId: guide.id });
		return guide ?? null;
	});

export async function roundOfGuide({ id }: Pick<Guide, 'id'>): Promise<Round> {
	const [round] = await db.select().from(rounds).where(eq(rounds.guideId, id));
	if (!round) throw new Error('This guided lesson has no round');
	return round;
}

/** Forgets what an earlier try has left. */
export const emptyGuide = (guide: Guide) =>
	db.transaction(async (tx) => {
		await tx.update(guides).set({ parts: [], seen: 0 }).where(eq(guides.id, guide.id));
		const theirs = tx.select({ id: rounds.id }).from(rounds).where(eq(rounds.guideId, guide.id));
		await tx.delete(exercises).where(sql`${exercises.roundId} in ${theirs}`);
	});

/** Puts parts at its end, with the questions about them. Nothing happens if it was deleted in the meantime. */
export const addParts = (guide: Guide, stages: { part: GuidePart; exercises: Exercise[] }[]) =>
	db.transaction(async (tx) => {
		const [there] = await tx.select().from(guides).where(eq(guides.id, guide.id)).for('update');
		// Whoever answers holds the round and may add a question too, so that both would take the same number.
		const [round] = await tx.select().from(rounds).where(eq(rounds.guideId, guide.id)).for('update');
		if (!there || !round) return;
		const parts = [...there.parts, ...stages.map(({ part }) => part)];
		await tx.update(guides).set({ parts }).where(eq(guides.id, guide.id));
		// What went wrong has come back in between, if they are quick.
		const [last] = await tx
			.select({ number: sql`coalesce(max(${exercises.number}), 0)`.mapWith(Number) })
			.from(exercises)
			.where(eq(exercises.roundId, round.id));
		const contents = stages.flatMap(({ exercises }) => exercises);
		const next = (last?.number ?? 0) + 1;
		if (contents.length)
			await tx
				.insert(exercises)
				.values(contents.map((content, index) => ({ roundId: round.id, number: next + index, content })));
	});

/** They go on from a part. From a page that was left open, nothing happens. */
export const passPart = ({ id }: Guide, part: number) =>
	db
		.update(guides)
		.set({ seen: part + 1 })
		.where(and(eq(guides.id, id), eq(guides.seen, part), sql`jsonb_array_length(${guides.parts}) > ${part}`));

const stageIn = (one: Shown) => one.stage ?? 0;
/** Where they are in it. `isWhole`: nothing more is being written. */
export function placeOfGuide(
	guide: Pick<Guide, 'id' | 'parts' | 'seen'>,
	shown: Shown[],
	isWhole = !currentJob(guideJob(guide.id))
) {
	const asked = shown.map((one) => ({
		...{ number: one.number, stage: stageIn(one), isAgain: one.isAgain, result: one.result }
	}));
	return { asked, place: placeIn(guide.parts.length, guide.seen, asked, isWhole) };
}

/** Notes that they are through with it, if they are. Not when the rest of it could not be written. */
export async function settleGuide({ id, courseId, unit }: Pick<Guide, 'id' | 'courseId' | 'unit'>, isWhole?: boolean) {
	const guide = await findGuide(courseId, unit);
	// Another one may have taken its place while it was being written.
	if (guide?.id !== id || guide.finishedAt || !guide.parts.length) return;
	if (failureOf('guide', guide.id, await findWork('guide', guide.id))) return;
	const { place } = placeOfGuide(guide, await readRound(await roundOfGuide(guide)), isWhole);
	if (place.at !== 'end') return;
	await db
		.update(guides)
		.set({ finishedAt: new Date() })
		.where(and(eq(guides.id, guide.id), isNull(guides.finishedAt)));
}

/** From its first part on, with nothing answered. What was written stays, as it cost something. */
async function unanswer(tx: Transaction, theirs: ReturnType<typeof eq>) {
	const ofThem = tx
		.select({ id: rounds.id })
		.from(rounds)
		.innerJoin(guides, eq(guides.id, rounds.guideId))
		.where(theirs);
	const inThem = sql`${exercises.roundId} in ${ofThem}`;
	await tx.delete(exercises).where(and(inThem, sql`${exercises.content} ->> 'again' is not null`));
	await tx
		.update(exercises)
		.set({ answer: null, result: null, checked: null, helped: false, answeredAt: null })
		.where(inThem);
}
export const repeatGuide = (guide: Guide) =>
	db.transaction(async (tx) => {
		await unanswer(tx, eq(guides.id, guide.id));
		await tx.update(guides).set({ seen: 0 }).where(eq(guides.id, guide.id));
	});
/** For somebody who begins the path again. */
export async function forgetGuides(tx: Transaction, courseId: string) {
	await unanswer(tx, eq(guides.courseId, courseId));
	await tx.update(guides).set({ seen: 0, finishedAt: null }).where(eq(guides.courseId, courseId));
}

/** What has been written with other settings, and nobody has looked at yet. */
export const dropUnseenGuides = (courseId: string) =>
	db
		.delete(guides)
		.where(and(eq(guides.courseId, courseId), eq(guides.seen, 0), isNull(guides.finishedAt)));

/** Those they have begun or finished, the first first. */
export const listSeenGuides = (courseId: string) =>
	db
		.select()
		.from(guides)
		.where(and(eq(guides.courseId, courseId), sql`(${guides.seen} > 0 or ${isNotNull(guides.finishedAt)})`))
		.orderBy(asc(guides.id));

export const questionsIn = async (guide: Guide) => exercisesOf((await roundOfGuide(guide)).id);
