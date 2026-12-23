import { expect, it } from 'vitest';
import { currentJob, followJob, jobFinished, lastFailure, onlyOnce, startJob } from './jobs.ts';

const explain = (error: unknown) => (error as Error).message;
const events = async (response: Response) =>
	(await response.text()).trim().split('\n').map((line) => JSON.parse(line));

it('runs one job per key', async () => {
	const gate = Promise.withResolvers<void>();
	expect(startJob('one', 'reply', () => gate.promise, explain)).toBe(true);
	expect(startJob('one', 'review', async () => {}, explain)).toBe(false);
	expect(currentJob('one')).toMatchObject({ kind: 'reply' });
	gate.resolve();
	await jobFinished('one');
	expect(currentJob('one')).toBeNull();
});

it('shows progress to everyone who follows, however late they join', async () => {
	const gate = Promise.withResolvers<void>();
	startJob<string>(
		'progress',
		'reply',
		async (report) => {
			report('half');
			await gate.promise;
			report('whole');
		},
		explain
	);
	const early = events(followJob('progress'));
	await new Promise((resolve) => setTimeout(resolve, 5));
	const late = events(followJob('progress'));
	gate.resolve();
	for (const seen of [await early, await late]) {
		expect(seen.at(-1)).toEqual({ done: true });
		expect(seen.at(-2)).toEqual({ progress: 'whole' });
	}
	expect(await events(followJob('progress'))).toEqual([{ done: true }]);
});

it('remembers a failure until the next try', async () => {
	startJob('broken', 'reply', () => Promise.reject(new Error('no luck')), explain);
	await jobFinished('broken');
	expect(lastFailure('broken')).toBe('no luck');
	startJob('broken', 'reply', async () => {}, explain);
	expect(lastFailure('broken')).toBeNull();
	await jobFinished('broken');
});

it('survives a reader who leaves', async () => {
	const gate = Promise.withResolvers<void>();
	startJob<string>('left', 'reply', (report) => gate.promise.then(() => report('x')), explain);
	await followJob('left').body?.cancel();
	gate.resolve();
	await jobFinished('left');
	expect(lastFailure('left')).toBeNull();
});

it('makes one thing of two clicks, unless the first one failed', async () => {
	let made = 0;
	const make = async () => ++made;
	expect(await Promise.all([onlyOnce('click', make), onlyOnce('click', make)])).toEqual([1, 1]);
	expect(await onlyOnce('click', make)).toBe(1);
	expect(await onlyOnce('other', make)).toBe(2);
	const fail = () => Promise.reject(new Error('no'));
	await expect(onlyOnce('fails', fail)).rejects.toThrow('no');
	expect(await onlyOnce('fails', make)).toBe(3);
	expect(await onlyOnce<number | null>('nothing', async () => null)).toBeNull();
	expect(await onlyOnce('nothing', make)).toBe(4);
});
