import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { startFakeVoice } from '../../../test/fake-voice.ts';
import { closeDb, db, migrate } from '../db.ts';
import { sounds } from '../schema.ts';
import { SoundCache } from './cache.ts';
import { partOf } from './range.ts';
import { isVoiceUp, prepareSounds, soundOf } from './voice.ts';

let voice: Awaited<ReturnType<typeof startFakeVoice>>;

beforeAll(async () => {
	await migrate();
	voice = await startFakeVoice();
	process.env.VOICE_URL = voice.url;
});
afterAll(async () => {
	delete process.env.VOICE_URL;
	await voice.close();
	await closeDb();
});
beforeEach(() => {
	voice.heard.length = 0;
	voice.status = 200;
	voice.until = Promise.resolve();
	vi.spyOn(console, 'error').mockImplementation(() => {});
});

let people = 0;
const somebody = () => `person ${++people}`;
const line = (text: string) => ({ text, language: 'es' });
const texts = () => voice.heard.map(({ text }) => text);
/** What the fake voice has written into a sound. */
const titleOf = (sound: Buffer | string) =>
	typeof sound === 'string' ? sound : String(sound.subarray(10, 10 + (sound[9] ?? 0)));
/** Keeps the voice busy until it is told to go on. */
function hold() {
	let go = () => {};
	voice.until = new Promise<void>((resolve) => (go = resolve));
	return go;
}
const starts = (text: string) => vi.waitFor(() => expect(texts()).toContain(text));

describe('soundOf', () => {
	it('has every line read once, also for somebody else', async () => {
		const sound = await soundOf(somebody(), { ...line('Hola'), voice: 'man' });
		expect(titleOf(sound)).toBe('man: Hola');
		expect(voice.heard).toEqual([{ text: 'Hola', language: 'es', voice: 'man' }]);
		expect(titleOf(await soundOf(somebody(), { ...line('Hola'), voice: 'man' }))).toBe('man: Hola');
		expect(voice.heard).toHaveLength(1);
		// Another voice or another language is another sound.
		await soundOf(somebody(), line('Hola'));
		await soundOf(somebody(), { text: 'Hola', language: 'it' });
		expect(voice.heard).toHaveLength(3);
	});

	it('has a line read once when it is asked for twice at the same time', async () => {
		const sounds = await Promise.all([1, 2, 3].map(() => soundOf(somebody(), line('a la vez'))));
		expect(sounds.map(titleOf)).toEqual(Array(3).fill('woman: a la vez'));
		expect(voice.heard).toHaveLength(1);
	});

	it('is silent when the voice is broken, and tries again the next time', async () => {
		voice.status = 500;
		expect(await soundOf(somebody(), line('roto'))).toBe('silent');
		voice.status = 200;
		expect(titleOf(await soundOf(somebody(), line('roto')))).toBe('woman: roto');
	});

	it('is silent without a voice, but still has what was read before', async () => {
		await soundOf(somebody(), line('de antes'));
		const { VOICE_URL } = process.env;
		process.env.VOICE_URL = 'http://127.0.0.1:1';
		expect(await soundOf(somebody(), line('nuevo'))).toBe('silent');
		process.env.VOICE_URL = '';
		expect(await soundOf(somebody(), line('nuevo'))).toBe('silent');
		expect(titleOf(await soundOf(somebody(), line('de antes')))).toBe('woman: de antes');
		process.env.VOICE_URL = VOICE_URL;
	});

	it('does what was asked for last first, and forgets taps from long ago', async () => {
		const person = somebody();
		const go = hold();
		const sounds = [soundOf(person, line('t0'))];
		await starts('t0');
		for (const text of ['t1', 't2', 't3', 't4']) {
			sounds.push(soundOf(person, line(text)));
			await new Promise((resolve) => setTimeout(resolve, 20));
		}
		go();
		const heard = await Promise.all(sounds);
		expect(texts()).toEqual(['t0', 't4', 't3', 't2']);
		expect(heard[1]).toBe('silent');
	});

	it('lets nobody have too much read, except what is there already', async () => {
		const person = somebody();
		for (let index = 0; index < 600; index++) await soundOf(person, line(`número ${index}`));
		expect(await soundOf(person, line('una más'))).toBe('busy');
		expect(titleOf(await soundOf(person, line('número 7')))).toBe('woman: número 7');
		expect(titleOf(await soundOf(somebody(), line('una más')))).toBe('woman: una más');
	});
});

describe('prepareSounds', () => {
	it('waits for its turn', async () => {
		const go = hold();
		await prepareSounds([line('uno'), line('dos'), line('tres'), line('…')]);
		await starts('uno');
		const tapped = soundOf(somebody(), line('ahora'));
		const next = soundOf(somebody(), line('tres'));
		await new Promise((resolve) => setTimeout(resolve, 50));
		go();
		await Promise.all([tapped, next]);
		await starts('dos');
		expect(texts().at(-1)).toBe('dos');
		expect(voice.heard).toHaveLength(4);
	});
});

it('knows whether the voice answers', async () => {
	vi.useFakeTimers({ toFake: ['Date'] });
	isVoiceUp();
	await vi.waitFor(() => expect(isVoiceUp()).toBe(true));
	voice.status = 503;
	vi.setSystemTime(Date.now() + 60_000);
	isVoiceUp();
	await vi.waitFor(() => expect(isVoiceUp()).toBe(false));
	vi.useRealTimers();
});

describe('SoundCache', () => {
	beforeEach(async () => void (await db.delete(sounds)));
	const names = async () => (await db.select({ key: sounds.key }).from(sounds).orderBy(sounds.key)).map(({ key }) => key);
	const lastUsed = (key: string, day: number) =>
		db.update(sounds).set({ usedAt: new Date(2020, 0, day) }).where(eq(sounds.key, key));

	it('gives back what it was given', async () => {
		const sound = Buffer.from([0, 255, 92, 39, 10, 128]);
		await new SoundCache().write('a', sound);
		expect(await new SoundCache().read('a')).toEqual(sound);
		expect(await new SoundCache().has('a')).toBe(true);
		expect(await new SoundCache().has('b')).toBe(false);
	});

	it('throws away what nobody has listened to for the longest time', async () => {
		const cache = new SoundCache(100);
		for (const [index, name] of ['a', 'b', 'c'].entries()) {
			await cache.write(name, Buffer.alloc(30));
			await lastUsed(name, index + 1);
		}
		await cache.read('a');
		await vi.waitFor(async () => {
			const [a] = await db.select().from(sounds).where(eq(sounds.key, 'a'));
			expect(a!.usedAt.getFullYear()).toBeGreaterThan(2020);
		});
		await cache.write('d', Buffer.alloc(30));
		expect(await names()).toEqual(['a', 'c', 'd']);
		expect(await cache.read('b')).toBeNull();
	});

	it('counts what is there from before, and the same sound once', async () => {
		await new SoundCache(100).write('old', Buffer.alloc(40));
		await lastUsed('old', 1);
		const cache = new SoundCache(100);
		await Promise.all([cache.write('new', Buffer.alloc(40)), cache.write('new', Buffer.alloc(40))]);
		await cache.write('new', Buffer.alloc(40));
		expect(await names()).toEqual(['new', 'old']);
		await cache.write('newer', Buffer.alloc(40));
		expect(await names()).toEqual(['new', 'newer']);
	});
});

describe('partOf', () => {
	const file = Buffer.from('0123456789');
	const ask = async (headers: Record<string, string> = {}) => {
		const response = partOf(file, new Request('http://x/', { headers }), 'tag', { A: 'b' });
		return [response.status, await response.text(), response.headers.get('content-range')];
	};

	it('answers with the part that was asked for', async () => {
		expect(await ask()).toEqual([200, '0123456789', null]);
		expect(await ask({ range: 'bytes=0-1' })).toEqual([206, '01', 'bytes 0-1/10']);
		expect(await ask({ range: 'bytes=4-' })).toEqual([206, '456789', 'bytes 4-9/10']);
		expect(await ask({ range: 'bytes=8-99' })).toEqual([206, '89', 'bytes 8-9/10']);
		expect(await ask({ range: 'bytes=-3' })).toEqual([206, '789', 'bytes 7-9/10']);
		expect(await ask({ range: 'bytes=0-1', 'if-range': '"tag"' })).toContain('01');
	});

	it('answers with everything when it does not understand', async () => {
		for (const range of ['bytes=-', 'bytes=0-1,3-4', 'lines=1-2'])
			expect(await ask({ range })).toEqual([200, '0123456789', null]);
		expect(await ask({ range: 'bytes=0-1', 'if-range': '"old"' })).toContain('0123456789');
	});

	it('says so when there is nothing there or nothing new', async () => {
		for (const range of ['bytes=10-', 'bytes=5-4', 'bytes=-0'])
			expect(await ask({ range })).toEqual([416, '', 'bytes */10']);
		expect(await ask({ 'if-none-match': '"tag"' })).toEqual([304, '', null]);
	});
});
