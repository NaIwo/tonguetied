// Work that outlives the request that started it, such as waiting for the teacher. Someone who
// closes the page and comes back finds the finished result, or watches the rest of the job.
import { randomUUID } from 'node:crypto';
import type { JobEvent } from '../follow.ts';

type Job = {
	id: string;
	kind: string;
	progress: unknown;
	listeners: Set<() => void>;
	finished: Promise<void>;
};

const FAILURES_KEPT = 1000;
/** One person can have a lesson open on a few devices, but not more. */
const MAX_LISTENERS = 10;
const jobs = new Map<string, Job>();
const failures = new Map<string, { reason: string; at: number }>();

/**
 * Starts a job unless one with the same key is running; returns whether it did. `explain` turns
 * an error into what the user is told by `lastFailure`.
 */
export function startJob<T>(
	key: string,
	kind: string,
	work: (report: (progress: T) => void) => Promise<unknown>,
	explain: (error: unknown) => string
) {
	if (jobs.has(key)) return false;
	failures.delete(key);

	const listeners = new Set<() => void>();
	const report = (progress: T) => {
		job.progress = progress;
		for (const listener of listeners) listener();
	};
	const job: Job = {
		id: randomUUID(),
		kind,
		progress: null,
		listeners,
		// In a then(), so that the job is registered before any of its work runs.
		finished: Promise.resolve()
			.then(() => work(report))
			.catch((error: unknown) => {
				failures.set(key, { reason: explain(error), at: Date.now() });
				const oldest = failures.keys().next().value;
				if (failures.size > FAILURES_KEPT && oldest) failures.delete(oldest);
			})
			.then(() => {
				jobs.delete(key);
				for (const listener of listeners) listener();
			})
	};
	jobs.set(key, job);
	return true;
}

export function currentJob(key: string) {
	const job = jobs.get(key);
	return job ? { id: job.id, kind: job.kind } : null;
}

/** What it has told so far. It may hold what a page must not know. */
export const jobProgress = (key: string) => jobs.get(key)?.progress ?? null;

/** Why the latest job with this key failed, until the next one starts. */
export const lastFailure = (key: string) => failures.get(key)?.reason ?? null;

/** What failed can start by itself again, as the reason is gone. */
export const forgetFailures = () => failures.clear();

const clicked = new Map<string, Promise<unknown>>();

/**
 * For buttons that make something new. Without JavaScript, or on a slow connection, two clicks are two
 * requests; within a few seconds the second one gets what the first one has made.
 */
export function onlyOnce<T>(key: string, make: () => Promise<T>): Promise<T> {
	const same = clicked.get(key);
	if (same) return same as Promise<T>;
	const made = make();
	clicked.set(key, made);
	const forget = () => clicked.delete(key);
	// Nothing was made, so there is nothing to get, and they may try again at once.
	made.then((it) => (it === null ? forget() : setTimeout(forget, 5000).unref()), forget);
	return made;
}

const PAUSE = 60_000;
/** For what starts by itself when a page is opened: not again at once, but not never either. */
export const hasJustFailed = (key: string) => Date.now() - (failures.get(key)?.at ?? 0) < PAUSE;

export const jobFinished = (key: string) => jobs.get(key)?.finished ?? Promise.resolve();

/** The progress of a job as lines of JSON, ending with `{"done": true}`. */
export function followJob(key: string) {
	const job = jobs.get(key);
	if (job && job.listeners.size >= MAX_LISTENERS) return new Response(null, { status: 429 });
	const encoder = new TextEncoder();
	let send = () => {};
	return new Response(
		new ReadableStream({
			start(controller) {
				const write = (event: JobEvent<unknown>) =>
					controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'));
				send = () => {
					const running = job && jobs.get(key) === job;
					// A slow reader skips steps; the next one contains everything anyway.
					if (running && (controller.desiredSize ?? 0) <= 0) return;
					// Also when there is none yet, because headers are only sent with the first line.
					if (job) write({ progress: job.progress });
					if (running) return;
					write({ done: true });
					controller.close();
					job?.listeners.delete(send);
				};
				job?.listeners.add(send);
				send();
			},
			cancel() {
				job?.listeners.delete(send);
			}
		}),
		{ headers: { 'content-type': 'application/x-ndjson' } }
	);
}
