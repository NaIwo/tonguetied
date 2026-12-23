import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Take } from './recorder.ts';
import { talk } from './talk.svelte.ts';

const take = (): Take => ({ wav: new Blob(['wav']), seconds: 2 });
const sent: FormData[] = [];
let answer: () => Promise<Response>;
const json = (body: object, status = 200) => async () => Response.json(body, { status });
const idsSent = () => sent.map((body) => body.get('take'));

beforeEach(() => {
	sent.length = 0;
	vi.stubGlobal('fetch', async (_: string, { body }: { body: FormData }) => {
		sent.push(body);
		return answer();
	});
});
afterEach(() => {
	for (const lesson of ['one', 'two'])
		for (let one; (one = talk.unsentIn(lesson)); ) talk.forget(one);
	vi.unstubAllGlobals();
});

it('keeps what did not arrive with its lesson, whatever is said in another one', async () => {
	answer = () => Promise.reject(new TypeError('no network'));
	const first = talk.keep(take(), 'one');
	await talk.send(first);
	await talk.send(talk.keep(take(), 'two'));
	expect(talk.unsentIn('one')).toBe(first);
	expect(first).toMatchObject({ problem: 'There is no connection.', isSending: false });
	expect(talk.unsentIn('two')).not.toBe(first);
	expect(talk.unsentIn('three')).toBeNull();

	// Again, with the same name, and to the lesson it belongs to.
	answer = json({ job: null });
	expect(await talk.send(first)).toEqual({ job: null });
	expect(new Set([idsSent()[0], idsSent()[2]])).toEqual(new Set([first.id]));
	expect(sent.at(-1)?.get('lesson')).toBe('one');
	expect(talk.unsentIn('one')).toBeNull();
	expect(talk.hasUnsent).toBe(true);
});

it('never replaces one with the next, even in the same lesson', async () => {
	const [first, second] = [talk.keep(take(), 'one', 'You were interrupted.'), talk.keep(take(), 'one')];
	expect(talk.unsentIn('one')).toBe(first);
	talk.forget(first);
	expect(talk.unsentIn('one')).toBe(second);
});

it('drops only what cannot be sent again', async () => {
	const one = talk.keep(take(), 'one');
	answer = json({ problem: 'ElevenLabs is busy.' }, 422);
	await talk.send(one);
	expect(talk.unsentIn('one')?.problem).toBe('ElevenLabs is busy.');
	answer = json({ message: 'Internal Error' }, 500);
	await talk.send(one);
	expect(talk.unsentIn('one')?.problem).toBe('That did not work.');
	answer = json({ problem: 'This lesson is gone.', isFinal: true }, 404);
	expect(await talk.send(one)).toMatchObject({ problem: 'This lesson is gone.' });
	expect(talk.unsentIn('one')).toBeNull();
});

it('waits until the teacher is done', async () => {
	answer = json({ job: { id: 'reply', kind: 'reply' } });
	const isFree = Promise.withResolvers<void>();
	const one = talk.keep(take(), 'one');
	const outcome = talk.send(one, isFree.promise);
	await Promise.resolve();
	expect(sent).toHaveLength(0);
	expect(one.isSending).toBe(true);
	isFree.resolve();
	expect(await outcome).toEqual({ job: { id: 'reply', kind: 'reply' } });
	expect(sent).toHaveLength(1);
});

it('remembers in the browser that the microphone opens by itself', () => {
	const kept = new Map<string, string>();
	vi.stubGlobal('localStorage', {
		getItem: (key: string) => kept.get(key) ?? null,
		setItem: (key: string, value: string) => kept.set(key, value),
		removeItem: (key: string) => kept.delete(key)
	});
	talk.recall();
	expect(talk.isHandsFree).toBe(false);
	talk.isHandsFree = true;
	expect(kept.size).toBe(1);
	talk.recall();
	expect(talk.isHandsFree).toBe(true);
	talk.isHandsFree = false;
	expect(kept.size).toBe(0);
	// Some browsers keep nothing, and say so by throwing.
	vi.stubGlobal('localStorage', undefined);
	talk.isHandsFree = true;
	expect(talk.isHandsFree).toBe(true);
	talk.isHandsFree = false;
});
