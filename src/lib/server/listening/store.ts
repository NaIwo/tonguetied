// What a learner has to listen to. The exercises about it are a round, see practice/rounds.ts.
import { and, count, desc, eq, isNull, lt, max, ne, or } from 'drizzle-orm';
import type { Exercise } from '../../exercises/types.ts';
import type { ClipForm } from '../../listening.ts';
import { db } from '../db.ts';
import { finishRound, type Round } from '../practice/rounds.ts';
import { clips, exercises, rounds, works } from '../schema.ts';
import { isId } from '../words/store.ts';
import type { Script } from './script.ts';

export type Clip = typeof clips.$inferSelect;

/** Newest first, with how far they are with the exercises. */
export const listClips = (courseId: string) =>
	db
		.select({
			...{ id: clips.id, title: clips.title, form: clips.form, createdAt: clips.createdAt },
			unit: clips.unit,
			...{ total: count(exercises.id), answered: count(exercises.answeredAt) },
			answeredAt: max(exercises.answeredAt)
		})
		.from(clips)
		.leftJoin(rounds, eq(rounds.clipId, clips.id))
		.leftJoin(exercises, eq(exercises.roundId, rounds.id))
		.where(eq(clips.courseId, courseId))
		.groupBy(clips.id)
		.orderBy(desc(clips.id));

/** The latest of these, while there is something left to do in it. */
export const unfinishedClip = (clips: Awaited<ReturnType<typeof listClips>>) =>
	clips.slice(0, 1).find(({ title, answered, total }) => title && answered < total) ?? null;

export async function findClip(courseId: string, id: string): Promise<Clip | null> {
	if (!isId(id)) return null;
	const [clip] = await db
		.select()
		.from(clips)
		.where(and(eq(clips.id, id), eq(clips.courseId, courseId)));
	return clip ?? null;
}

/** The exercises about a clip. Null if they only wanted to listen. */
export async function roundOf(clipId: string): Promise<Round | null> {
	const [round] = await db.select().from(rounds).where(eq(rounds.clipId, clipId));
	return round ?? null;
}

/** One that does not have any words yet. */
export async function addClip(
	courseId: string,
	clip: { form: ClipForm | null; about: string; unit: string | null }
) {
	const [added] = await db.insert(clips).values({ courseId, ...clip }).returning({ id: clips.id });
	if (!added) throw new Error('The clip was not saved');
	return added.id;
}

/** Saves what is said together with the exercises about it, or neither of them. */
export const fillClip = (
	id: string,
	script: Script & { sources?: string[] },
	round: Round | null,
	contents: Exercise[]
) =>
	db.transaction(async (tx) => {
		const { title, situation, form, lines, sources } = script;
		const filled = await tx
			.update(clips)
			.set({ title, situation, lines, sources, ...(form && { form }) })
			.where(eq(clips.id, id))
			.returning({ id: clips.id });
		// It may have been deleted in the meantime.
		if (!filled.length || !round) return;
		const rows = contents.map((content, index) => ({ roundId: round.id, number: index + 1, content }));
		if (rows.length) await tx.insert(exercises).values(rows);
		else await tx.update(rounds).set({ finishedAt: new Date() }).where(eq(rounds.id, round.id));
	});

/** How long the last one was to be that they have asked for, in minutes. 0 when nobody knows. */
export async function lastLength(courseId: string) {
	const [last] = await db
		.select({ size: works.size })
		.from(works)
		.where(and(eq(works.courseId, courseId), eq(works.kind, 'clip')))
		.orderBy(desc(works.startedAt))
		.limit(1);
	return last?.size ?? 0;
}

export async function deleteClip(courseId: string, id: string) {
	if (isId(id)) await db.delete(clips).where(and(eq(clips.id, id), eq(clips.courseId, courseId)));
}

/** The latest ones they had before this one. */
export const clipsBefore = ({ id, courseId }: Clip, limit: number) =>
	db
		.select({ title: clips.title, situation: clips.situation, form: clips.form })
		.from(clips)
		.where(and(eq(clips.courseId, courseId), lt(clips.id, id), ne(clips.title, '')))
		.orderBy(desc(clips.id))
		.limit(limit);

/** The one this is another one of: about the same thing, in their words or by its title. */
export async function sameTopic({ id, courseId, about }: Clip) {
	if (!about) return null;
	const [before] = await db
		.select({ title: clips.title, lines: clips.lines })
		.from(clips)
		.where(
			and(
				...[eq(clips.courseId, courseId), lt(clips.id, id), ne(clips.title, '')],
				or(eq(clips.about, about), eq(clips.title, about))
			)
		)
		.orderBy(desc(clips.id))
		.limit(1);
	return before ?? null;
}

/** They have looked at what is said, so what they have not answered yet is no longer by ear alone. */
export async function openTranscript(roundId: string) {
	await db
		.update(exercises)
		.set({ helped: true })
		.where(and(eq(exercises.roundId, roundId), isNull(exercises.result)));
	await finishRound(roundId);
}
