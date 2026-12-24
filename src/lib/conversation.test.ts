import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Conversation, INTERRUPTED } from './conversation.svelte.ts';
import type { Moment } from './moment.ts';
import { RecorderError } from './recorder.ts';
import { aloud } from './speech.ts';
import { talk, type Answer } from './talk.svelte.ts';
import { Tape } from './tape.svelte.ts';
import { player } from './voice.svelte.ts';

/** The microphone, which hears what the tests let it hear, see turns.test.ts. */
const mic = vi.hoisted(() => ({
	onmoment: (_: Moment, _at: number) => {},
	onend: () => {},
	taken: [] as [number, number][],
	isOpen: false,
	refuses: null as Error | null
}));
vi.mock('./open-mic.ts', () => ({
	openMic: async (options: Pick<typeof mic, 'onmoment' | 'onend'>) => {
		if (mic.refuses) throw mic.refuses;
		Object.assign(mic, options, { isOpen: true });
		return {
			take: async (from: number, to: number) => {
				mic.taken.push([from, to]);
				return { wav: new Blob(['wav']), seconds: to - from };
			},
			close: () => (mic.isOpen = false)
		};
	}
}));

class FakeAudio {
	static last: FakeAudio;
	src = '';
	currentTime = 0;
	duration = 4;
	volume = 1;
	paused = true;
	ended = false;
	onplaying?: () => void;
	onended?: () => void;
	constructor() {
		FakeAudio.last = this;
	}
	async play() {
		this.paused = false;
	}
	pause() {
		this.paused = true;
	}
}

const WORDS = 'WYWrpoWXXQWxrwWWSXXRnWXUOVXXVXXVOb';
const COUGHS = 'aaWYWaaa';
const LAUGH = 'pqXXrpWXVrqWWsqVWrqVUqpTUpo';
const quiet = (seconds: number) => 'a'.repeat(Math.round(seconds * 25));
let now = 0;
/** Lets some time go by, with everything that is waited for in between. */
async function hear(sequence: string) {
	for (const one of sequence) {
		now += 0.04;
		mic.onmoment({ level: (one.toLowerCase().charCodeAt(0) - 97) / 26, hasVoice: one !== one.toLowerCase() }, now);
		await vi.advanceTimersByTimeAsync(40);
	}
}

const REPLY = 'Una hermana, qué bien. Yo conozco a muchas personas con hermanas. ¿Y qué película visteis?';
let tape: Tape;
let isBusy = false;
const answered: Extract<Answer, { job: unknown }>[] = [];
function begin(level: 'A1' | 'C1' = 'A1') {
	const one = new Conversation({
		...{ lesson: 'one', level, isBusy: () => isBusy },
		reply: () => ({ tape, text: REPLY }),
		onanswer: (answer) => answered.push(answer)
	});
	now = 0;
	return one;
}
/** The teacher begins to be heard. */
async function speak() {
	isBusy = false;
	tape = new Tape();
	tape.fill(aloud(REPLY, 'es'), true);
	tape.from(0);
	FakeAudio.last.currentTime = 0.1;
	FakeAudio.last.onplaying?.();
}

const sent: { part: string; isOpen: boolean; heard: string | null; before: string; take: string }[] = [];
/** What the server says, one after the other. The last one is said to everything after it. */
let answers: (Answer | Promise<Answer>)[] = [];
const job = { id: 'reply', kind: 'reply' };

beforeEach(() => {
	vi.useFakeTimers({ now: Date.now() + 1_000_000 });
	vi.stubGlobal('window', {});
	vi.stubGlobal('Audio', FakeAudio);
	vi.stubGlobal('fetch', async (address: string, { body }: { body?: FormData } = {}) => {
		if (address !== '/say' || !body) return new Response('');
		const field = (name: string) => String(body.get(name) ?? '');
		sent.push({
			...{ part: field('part'), before: field('before'), take: field('take') },
			...{ isOpen: body.has('open'), heard: body.has('heard') ? field('heard') : null }
		});
		const answer = await (answers.length > 1 ? answers.shift() : answers[0]);
		return Response.json(answer);
	});
	player.setUp({ speed: 100, isUp: true });
	player.unlock();
	tape = new Tape();
	isBusy = false;
	Object.assign(mic, { refuses: null, taken: [], isOpen: false });
	sent.length = answered.length = 0;
	answers = [];
});
afterEach(() => {
	for (let one; (one = talk.unsentIn('one')); ) talk.forget(one);
	player.stop();
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('a turn', () => {
	it('is sent when they pause, with what came just before they were noticed', async () => {
		answers = [{ job, text: 'Hola.' }];
		const one = begin();
		void one.open();
		expect(one.state).toBe('opening');
		await hear(quiet(2) + WORDS.slice(0, 6));
		expect(one).toMatchObject({ state: 'open', isHearing: true });
		await hear(WORDS + quiet(1));
		expect(sent).toMatchObject([{ part: '1', isOpen: true, heard: null, before: '' }]);
		expect(mic.taken[0]?.[0]).toBeLessThan(2);
		expect(answered).toEqual([{ job, text: 'Hola.' }]);
		expect(one).toMatchObject({ isHearing: false, text: 'Hola.' });
	});

	it('is waited for when it does not sound finished, and then sent as it is', async () => {
		answers = [{ is: 'open', text: 'Quiero un' }, { job, text: 'Quiero un' }];
		const one = begin();
		void one.open();
		await hear(quiet(1) + WORDS + quiet(1));
		expect(one).toMatchObject({ isHearing: true, isWaiting: true, text: 'Quiero un' });
		await hear(quiet(4));
		// The same recording, which is not paid for again.
		expect(sent.map(({ part, isOpen }) => [part, isOpen])).toEqual([['1', true], ['1', false]]);
		expect(mic.taken).toHaveLength(1);
		expect(one).toMatchObject({ isHearing: false, isWaiting: false });
	});

	it('is looked at after a third of a second, and not waited for any longer than two', async () => {
		answers = [{ is: 'open', text: 'Quiero un' }];
		const one = begin();
		void one.open();
		await hear(quiet(1) + WORDS + quiet(0.2));
		expect(sent).toHaveLength(0);
		await hear(quiet(0.3));
		expect(sent.map(({ isOpen }) => isOpen)).toEqual([true]);
		await hear(quiet(1.3));
		expect(sent).toHaveLength(1);
		await hear(quiet(0.4));
		expect(sent.map(({ isOpen }) => isOpen)).toEqual([true, false]);
	});

	it('is sent once when it is answered only after they were waited for long enough', async () => {
		const slow = Promise.withResolvers<Answer>();
		answers = [slow.promise];
		const one = begin();
		void one.open();
		await hear(quiet(1) + WORDS + quiet(3));
		slow.resolve({ job, text: 'Hola.' });
		await hear(quiet(1));
		expect(sent).toHaveLength(1);
		expect(answered).toHaveLength(1);
		expect(one).toMatchObject({ isHearing: false, isWaiting: false });
	});

	it('goes on when they do, although the teacher is thinking already', async () => {
		answers = [{ job, text: 'Ayer fui.' }, { job: { ...job, id: 'other' }, text: 'Ayer fui al cine.' }];
		const one = begin();
		void one.open();
		await hear(quiet(1) + WORDS + quiet(1));
		isBusy = true;
		await hear(quiet(1) + WORDS);
		expect(one.isHearing).toBe(true);
		await hear(quiet(1));
		expect(sent.map(({ part }) => part)).toEqual(['1', '2']);
		expect(new Set(sent.map(({ take }) => take)).size).toBe(1);
		// All of it once more, from the beginning.
		expect(mic.taken[1]?.[0]).toBe(mic.taken[0]?.[0]);
		expect(answered).toHaveLength(2);
	});

	it('goes on even when the teacher has been waited for in vain, and began to speak only now', async () => {
		answers = [{ job, text: 'Ayer fui.' }];
		const one = begin();
		void one.open();
		await speak();
		await hear('E'.repeat(80));
		player.stop();
		await hear(quiet(1) + WORDS + quiet(6));
		await speak();
		await hear('E'.repeat(10) + WORDS);
		player.stop();
		await hear(quiet(1));
		expect(sent.at(-1)).toMatchObject({ part: '2', heard: null });
		expect(one.isHearing).toBe(false);
	});

	it('is a new one once the answer was heard', async () => {
		answers = [{ job, text: 'Hola.' }];
		const one = begin();
		void one.open();
		await hear(quiet(1) + WORDS + quiet(1));
		await speak();
		await hear('E'.repeat(60));
		player.stop();
		// What belongs to the answer may still take a moment.
		await hear(quiet(1) + WORDS + quiet(1));
		expect(sent.map(({ part }) => part)).toEqual(['1', '1']);
		expect(new Set(sent.map(({ take }) => take)).size).toBe(2);
	});

	it('may be longer than a recording', async () => {
		answers = [{ is: 'open', text: 'Primero.' }, { is: 'open', text: 'Primero. Segundo.' }];
		const one = begin();
		void one.open();
		// Never a pause that is long enough.
		await hear(quiet(1) + (WORDS + quiet(0.2)).repeat(24));
		await hear(quiet(1));
		expect(sent.length).toBeGreaterThan(1);
		expect(sent.at(-1)).toMatchObject({ before: expect.stringContaining('Primero.') });
		for (const [from, to] of mic.taken) expect(to - from).toBeLessThan(30);
		expect(mic.taken[1]?.[0]).toBe(mic.taken[0]?.[1]);
	});
});

describe('noise', () => {
	it('is no turn, and after a while something else is offered', async () => {
		answers = [{ problem: 'Nothing was heard.', isFinal: true }];
		const one = begin();
		void one.open();
		for (const _ of [1, 2, 3]) {
			expect(one.isNoisy).toBe(false);
			await hear(quiet(1) + COUGHS + quiet(2));
			expect(one).toMatchObject({ isHearing: false, problem: '', state: 'open' });
		}
		expect(one.isNoisy).toBe(true);
		expect(answered).toEqual([]);
	});

	it('leaves the answer alone that is on its way, or paused because of it', async () => {
		answers = [{ job, text: 'Hola.' }];
		const one = begin();
		void one.open();
		await hear(quiet(1) + WORDS + quiet(1));
		isBusy = true;
		// The server leaves out the laugh, so it is what was answered already.
		await hear(LAUGH + quiet(1));
		expect(answered.map(({ text }) => text)).toEqual(['Hola.', 'Hola.']);
		expect(one).toMatchObject({ isHearing: false, isWaiting: false });
		expect(talk.unsentIn('one')).toBeNull();
	});

	it('is not kept when they leave in the middle of it, or before the server has said that it was nothing', async () => {
		const one = begin();
		void one.open();
		await hear(quiet(1) + LAUGH + LAUGH);
		expect(one.isHearing).toBe(true);
		one.close();
		await vi.advanceTimersByTimeAsync(1);
		expect(talk.unsentIn('one')).toBeNull();

		const slow = Promise.withResolvers<Answer>();
		answers = [slow.promise];
		void one.open();
		await hear(quiet(1) + LAUGH + quiet(1));
		expect(sent).toHaveLength(1);
		one.close();
		slow.resolve({ is: 'nothing', text: '' });
		await vi.advanceTimersByTimeAsync(1);
		expect(talk.unsentIn('one')).toBeNull();
	});

	it('does not cost them the beginning of what they say after it', async () => {
		const slow = Promise.withResolvers<Answer>();
		answers = [slow.promise, { job, text: 'Hola.' }];
		const one = begin();
		void one.open();
		await hear(quiet(1) + COUGHS + quiet(1) + WORDS);
		slow.resolve({ problem: 'Nothing was heard.', isFinal: true });
		await hear(quiet(1));
		expect(sent.map(({ part }) => part)).toEqual(['1', '2']);
		expect(answered).toHaveLength(1);
	});
});

describe('cutting in', () => {
	async function cutIn() {
		const one = begin();
		void one.open();
		await hear(quiet(1));
		await speak();
		FakeAudio.last.currentTime = 2;
		await hear('E'.repeat(70));
		expect(tape.state).toBe('playing');
		await hear(WORDS.slice(0, 20));
		return one;
	}

	it('stops the teacher at once, and tells how much was heard', async () => {
		answers = [{ job, text: 'Espera.' }];
		const one = await cutIn();
		expect(FakeAudio.last.paused).toBe(true);
		expect(tape.state).toBe('paused');
		expect(one.isHearing).toBe(true);
		await hear(quiet(1));
		expect(sent[0]?.heard).toBe('Una hermana');
		expect(answered).toHaveLength(1);
	});

	it('is forgotten when it was nothing, and the teacher goes on', async () => {
		answers = [{ is: 'nothing', text: 'Mhm.' }];
		const one = await cutIn();
		await hear(quiet(1));
		expect(FakeAudio.last.paused).toBe(false);
		expect(one).toMatchObject({ isHearing: false, isNoisy: false });
		expect(FakeAudio.last.currentTime).toBe(2);
	});

	it('is quieter as soon as somebody may be about to', async () => {
		const one = begin();
		void one.open();
		await hear(quiet(1));
		await speak();
		await hear('E'.repeat(70) + 'XXXX');
		expect(FakeAudio.last.volume).toBeLessThan(1);
		await hear('E'.repeat(10));
		expect(FakeAudio.last.volume).toBe(1);
		expect(one.isHearing).toBe(false);
	});
});

describe('nothing is lost', () => {
	it('when they pause in the middle of something', async () => {
		const one = begin();
		void one.open();
		await hear(quiet(1) + WORDS);
		one.pause();
		await vi.advanceTimersByTimeAsync(1);
		expect(mic.isOpen).toBe(false);
		expect(talk.unsentIn('one')).toMatchObject({ problem: INTERRUPTED, said: { part: 1, isOpen: false } });
		expect(sent).toEqual([]);
	});

	it('when there is no connection', async () => {
		const one = begin();
		void one.open();
		vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));
		await hear(quiet(1) + WORDS + quiet(1));
		expect(one.state).toBe('paused');
		expect(talk.unsentIn('one')?.problem).toBe('There is no connection.');
	});

	it('when it is paused while the server is still writing it down', async () => {
		const slow = Promise.withResolvers<Answer>();
		answers = [slow.promise];
		const one = begin();
		void one.open();
		await hear(quiet(1) + WORDS + quiet(1));
		one.pause();
		slow.resolve({ job, text: 'Hola.' });
		await vi.advanceTimersByTimeAsync(1);
		expect(answered).toHaveLength(1);
		expect(talk.unsentIn('one')).toBeNull();
	});

	it('when somebody laughs after it, before the server has answered', async () => {
		const slow = Promise.withResolvers<Answer>();
		answers = [slow.promise];
		const one = begin();
		void one.open();
		await hear(quiet(1) + WORDS + quiet(4) + LAUGH);
		one.pause();
		await vi.advanceTimersByTimeAsync(1);
		expect(talk.unsentIn('one')).not.toBeNull();
	});

	it('but a cough is, and what was answered', async () => {
		answers = [{ job, text: 'Hola.' }];
		const one = begin();
		void one.open();
		await hear(quiet(1) + 'WYWW');
		one.close();
		void one.open();
		await hear(quiet(1) + WORDS + quiet(1));
		one.close();
		await vi.advanceTimersByTimeAsync(1);
		expect(talk.unsentIn('one')).toBeNull();
	});
});

describe('the microphone', () => {
	it('is closed when nobody is there, and says why', async () => {
		const one = begin();
		void one.open();
		await hear(quiet(42));
		expect(one).toMatchObject({ state: 'paused', notice: 'You have been quiet for a while.' });
		expect(mic.isOpen).toBe(false);
	});

	it('is closed when nobody has touched anything for half an hour, as it may be a television', async () => {
		const one = begin();
		void one.open();
		await hear(quiet(1));
		vi.setSystemTime(Date.now() + 31 * 60_000);
		await hear(WORDS);
		expect(one).toMatchObject({ state: 'paused', notice: 'Are you still there?' });
		expect(sent).toEqual([]);
	});

	it('says what is wrong with it, and can be tried again', async () => {
		mic.refuses = new RecorderError('refused');
		const one = begin();
		await one.open();
		expect(one).toMatchObject({ state: 'paused', problem: expect.stringContaining('Allow the microphone') });
		mic.refuses = null;
		await one.open();
		expect(one).toMatchObject({ state: 'open', problem: '' });
		mic.onend();
		expect(one).toMatchObject({ state: 'paused', notice: 'The microphone was closed.' });
	});

	it('goes on with the reply after a pause', async () => {
		const one = begin();
		void one.open();
		await hear(quiet(1));
		await speak();
		await hear('E'.repeat(10));
		one.pause();
		expect(tape.state).toBe('paused');
		await one.open();
		expect(FakeAudio.last.paused).toBe(false);
	});
});
