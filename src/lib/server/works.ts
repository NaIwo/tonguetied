// What Claude makes for somebody while they do something else: a round, a recording, a text. The work
// is a job, see jobs.ts, and gone when the app stops. What is kept here stays: how long it took, why
// nothing came of it, and whether anybody has seen it yet.
import { and, desc, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import type { Making, WorkKind } from '../making.ts';
import { db } from './db.ts';
import { currentJob, jobProgress, startJob } from './jobs.ts';
import { works } from './schema.ts';

export type Work = typeof works.$inferSelect;

/** Which column says what a work is about. */
const ITEMS = { round: works.roundId, clip: works.clipId, text: works.textId, copy: works.textId };
const itemOf = (kind: WorkKind, id: string) => ({
	roundId: kind === 'round' ? id : null,
	clipId: kind === 'clip' ? id : null,
	textId: kind === 'text' || kind === 'copy' ? id : null
});

/** The job of a work goes by the name of what it makes. */
export const workJob = (kind: WorkKind, id: string) => `${kind === 'copy' ? 'text' : kind}:${id}`;

type About = { kind: WorkKind; id: string; courseId: string; size?: number };

/** What a row is about is not there. */
const isMissing = (error: unknown) =>
	error instanceof Error && (error.cause as { code?: string } | undefined)?.code === '23503';

/** Something went wrong, and there are words for it already. */
class Explained extends Error {}

/** Makes it, unless that is going on already. What was there about an earlier try is forgotten. */
export const startWork = <T>(
	{ kind, id, courseId, size = 0 }: About,
	work: (report: (progress: T) => void) => Promise<unknown>,
	explain: (error: unknown) => string
) =>
	startJob<T>(
		workJob(kind, id),
		kind,
		async (report) => {
			const fresh = { kind, size, startedAt: new Date(), endedAt: null, failure: null, openedAt: null };
			try {
				await db
					.insert(works)
					.values({ courseId, ...itemOf(kind, id), ...fresh })
					.onConflictDoUpdate({ target: ITEMS[kind], set: fresh });
			} catch (error) {
				// They have deleted it already.
				if (isMissing(error)) return;
				throw error;
			}
			const end = (failure: string | null) =>
				db.update(works).set({ endedAt: new Date(), failure }).where(eq(ITEMS[kind], id));
			try {
				await work(report);
			} catch (error) {
				const reason = explain(error);
				await end(reason);
				throw new Explained(reason);
			}
			await end(null);
		},
		(error) => (error instanceof Explained ? error.message : explain(error))
	);

export async function findWork(kind: WorkKind, id: string): Promise<Work | null> {
	const [work] = await db.select().from(works).where(eq(ITEMS[kind], id));
	return work ?? null;
}

/** Somebody has something of it before them. Until then it is announced, see begun.ts. */
export const markOpened = (kind: WorkKind, id: string) =>
	db.update(works).set({ openedAt: new Date() }).where(and(eq(ITEMS[kind], id), isNull(works.openedAt)));

export const CUT_OFF = 'The app was restarted in the middle of it.';

/** Why nothing, or not all of it, was made. Null as long as it is being made, too. */
export const failureOf = (work: Work | null, isGoingOn: boolean) =>
	!work || isGoingOn ? null : work.endedAt ? work.failure : CUT_OFF;

/** Until this computer has made so many of a kind, nobody knows better. In seconds. */
const ENOUGH = 5;
const GUESSES: Record<WorkKind, number> = { round: 60, clip: 75, text: 35, copy: 60 };
const LATEST = 20;
const SHARE = 0.8;

/** How long it takes here, in seconds: what four of five of the latest have stayed under. */
export async function timeFor(kind: WorkKind, size = 0) {
	const latest = await db
		.select({
			size: works.size,
			seconds: sql<number>`extract(epoch from ${works.endedAt} - ${works.startedAt})`.mapWith(Number)
		})
		.from(works)
		.where(and(eq(works.kind, kind), isNotNull(works.endedAt), isNull(works.failure)))
		.orderBy(desc(works.endedAt))
		.limit(LATEST);
	const same = latest.filter((one) => one.size === size);
	const alike = (same.length < ENOUGH ? latest : same).map(({ seconds }) => seconds).sort((a, b) => a - b);
	if (alike.length < ENOUGH) return GUESSES[kind];
	return Math.max(1, Math.ceil(alike[Math.ceil(alike.length * SHARE) - 1] ?? GUESSES[kind]));
}

/** How far it is. Null when nothing is being made. */
export async function makingOf(work: Work | null, now = Date.now()): Promise<Making | null> {
	const id = work && (work.roundId ?? work.clipId ?? work.textId);
	if (!work || !id) return null;
	const key = workJob(work.kind, id);
	if (!currentJob(key)) return null;
	const { written, of } = (jobProgress(key) ?? {}) as Partial<Making>;
	return {
		since: Math.max(0, Math.round((now - work.startedAt.getTime()) / 1000)),
		takes: await timeFor(work.kind, work.size),
		...(of && { written, of })
	};
}
