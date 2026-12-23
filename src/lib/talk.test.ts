import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { talk } from './talk.svelte.ts';

const said = (lesson: string) => ({
	id: crypto.randomUUID(),
	lesson,
	take: { wav: new Blob(['wav']), seconds: 2 }
});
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
	const first = talk.keep(said('one'));
	await talk.send(first);
	await talk.send(talk.keep(said('two')));
	expect(talk.unsentIn('one')).toBe(first);
	expect(first).toMatchObject({ problem: 'There is no connection.', isSending: false });
	expect(talk.unsentIn('two')).not.toBe(first);
	expect(talk.unsentIn('three')).toBeNull();

	// Again, with the same name, and to the lesson it belongs to.
	answer = json({ job: null, text: 'Hola' });
	expect(await talk.send(first)).toEqual({ job: null, text: 'Hola' });
	expect(new Set([idsSent()[0], idsSent()[2]])).toEqual(new Set([first.said.id]));
	expect(sent.at(-1)?.get('lesson')).toBe('one');
	expect(talk.unsentIn('one')).toBeNull();
	expect(talk.hasUnsent).toBe(true);
});

it('never replaces one with the next, even in the same lesson', async () => {
	const [first, second] = [talk.keep(said('one'), 'You were interrupted.'), talk.keep(said('one'))];
	expect(talk.unsentIn('one')).toBe(first);
	talk.forget(first);
	expect(talk.unsentIn('one')).toBe(second);
});

it('drops only what cannot be sent again', async () => {
	const one = talk.keep(said('one'));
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
	const one = talk.keep(said('one'));
	const outcome = talk.send(one, isFree.promise);
	await Promise.resolve();
	expect(sent).toHaveLength(0);
	expect(one.isSending).toBe(true);
	isFree.resolve();
	expect(await outcome).toEqual({ job: { id: 'reply', kind: 'reply' } });
	expect(sent).toHaveLength(1);
});
