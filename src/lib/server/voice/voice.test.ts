import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { startFakeVoice } from '../../../test/fake-voice.ts';
import { closeDb, db, migrate } from '../db.ts';
import { voiceLimit } from '../limits.ts';
import { sounds, users } from '../schema.ts';
import { SoundCache } from './cache.ts';
import { partOf } from './range.ts';
import { isLocalUp } from './local.ts';
import { asSound } from './sound.ts';
import { prepareSounds, soundOf } from './voice.ts';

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
	voice.instead = null;
	voice.until = Promise.resolve();
	vi.spyOn(console, 'error').mockImplementation(() => {});
});

const somebody = () => randomUUID();
const line = (text: string) => ({ text, language: 'es' });
const texts = () => voice.heard.map(({ text }) => text);
/** What the fake voice has written into a sound. */
const titleOf = (heard: Awaited<ReturnType<typeof soundOf>>) =>
	typeof heard === 'string' ? heard : String(heard.sound.subarray(10, 10 + (heard.sound[9] ?? 0)));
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
		for (const text of ['t1', 't2', 't3', 't4']) sounds.push(soundOf(person, line(text)));
		expect(await sounds[1]).toBe('silent');
		go();
		const heard = await Promise.all(sounds);
		expect(texts()).toEqual(['t0', 't4', 't3', 't2']);
		expect(heard[1]).toBe('silent');
	});

	it('keeps a line that somebody else still waits for', async () => {
		const [ola, jan] = [somebody(), somebody()];
		const go = hold();
		const first = soundOf(ola, line('w0'));
		await starts('w0');
		const [olas, jans] = [ola, jan].map((person) => soundOf(person, line('both')));
		const others = ['w1', 'w2', 'w3', 'w4'].map((text) => soundOf(ola, line(text)));
		expect(await others[0]).toBe('silent');
		go();
		expect(titleOf((await jans)!)).toBe('woman: both');
		expect(titleOf((await olas)!)).toBe('woman: both');
		await Promise.all([first, ...others]);
	});

	it('lets people take turns', async () => {
		const [ola, jan, ewa] = [somebody(), somebody(), somebody()];
		const go = hold();
		const all = [soundOf(ola, line('x0'))];
		await starts('x0');
		for (const text of ['o1', 'o2', 'o3']) all.push(soundOf(ola, line(text)));
		all.push(soundOf(jan, line('j1')), soundOf(ewa, line('e1')), soundOf(ewa, line('e2')));
		await new Promise((resolve) => setTimeout(resolve, 300));
		go();
		await Promise.all(all);
		const order = texts().slice(1).map((text) => text[0]).join('');
		expect([...order.slice(0, 3)].toSorted()).toEqual(['e', 'j', 'o']);
		expect(order.slice(3)).toMatch(/^(eoo|oeo)$/);
		expect(texts().indexOf('e2')).toBeLessThan(texts().indexOf('e1'));
	});

	it('takes nothing for a sound that is none', async () => {
		for (const wrong of ['', '<html>'.repeat(300), 'ID3']) {
			voice.instead = Buffer.from(wrong);
			expect(await soundOf(somebody(), line('mal'))).toBe('silent');
		}
		voice.instead = null;
		expect(titleOf(await soundOf(somebody(), line('mal')))).toBe('woman: mal');
		expect(() => asSound(Buffer.concat([Buffer.from([0xff, 0xfb]), Buffer.alloc(2000)]))).not.toThrow();
	});

	it('does not wait for a service that hangs until it is well again', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		voice.status = 504;
		expect(await soundOf(somebody(), line('colgado'))).toBe('silent');
		expect(isLocalUp()).toBe(false);
		voice.status = 200;
		voice.heard.length = 0;
		expect(await soundOf(somebody(), line('colgado'))).toBe('silent');
		expect(voice.heard).toEqual([]);
		vi.setSystemTime(Date.now() + 60_000);
		await vi.waitFor(async () => expect(titleOf(await soundOf(somebody(), line('colgado')))).toBe('woman: colgado'));
		vi.useRealTimers();
	});

	it('lets nobody have too much read, except what is there already', async () => {
		const person = somebody();
		await soundOf(person, line('número 7'));
		// Most of them are given up for later ones, and count all the same.
		await Promise.all(Array.from({ length: 99 }, (_, index) => soundOf(person, line(`otro ${index}`))));
		let left = 0;
		while (voiceLimit.hit(person)) left++;
		expect(left).toBe(3500);
		expect(await soundOf(person, line('una más'))).toBe('busy');
		// In words, as it says them badly in digits.
		expect(titleOf(await soundOf(person, line('número 7')))).toBe('woman: número siete');
		expect(titleOf(await soundOf(somebody(), line('una más')))).toBe('woman: una más');
	});
});

describe('prepareSounds', () => {
	it('waits for its turn', async () => {
		const go = hold();
		await prepareSounds(somebody(), [line('uno'), line('dos'), line('tres'), line('…')]);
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
	isLocalUp();
	await vi.waitFor(() => expect(isLocalUp()).toBe(true));
	voice.status = 503;
	await vi.waitFor(() => {
		// Again and again, as somebody may have asked just before.
		vi.setSystemTime(Date.now() + 60_000);
		expect(isLocalUp()).toBe(false);
	});
	vi.useRealTimers();
});

describe('SoundCache', () => {
	const silence = (size: number) => ({ sound: Buffer.alloc(size), words: null });
	beforeEach(async () => void (await db.delete(sounds)));
	const names = async () => (await db.select({ key: sounds.key }).from(sounds).orderBy(sounds.key)).map(({ key }) => key);
	const lastUsed = (key: string, day: number) =>
		db.update(sounds).set({ usedAt: new Date(2020, 0, day) }).where(eq(sounds.key, key));

	it('gives back what it was given', async () => {
		const kept = { sound: Buffer.from([0, 255, 92, 39, 10, 128]), words: [0, 0.25] };
		await new SoundCache().write('a', kept);
		expect(await new SoundCache().read('a')).toEqual(kept);
		expect(await new SoundCache().has('a')).toBe(true);
		expect(await new SoundCache().has('b')).toBe(false);
	});

	it('throws away what nobody has listened to for the longest time', async () => {
		const cache = new SoundCache(100);
		for (const [index, name] of ['a', 'b', 'c'].entries()) {
			await cache.write(name, silence(30));
			await lastUsed(name, index + 1);
		}
		await cache.read('a');
		await vi.waitFor(async () => {
			const [a] = await db.select().from(sounds).where(eq(sounds.key, 'a'));
			expect(a!.usedAt.getFullYear()).toBeGreaterThan(2020);
		});
		await cache.write('d', silence(30));
		expect(await names()).toEqual(['a', 'c', 'd']);
		expect(await cache.read('b')).toBeNull();
	});

	it('keeps what was paid for longer than what was not', async () => {
		const ola = randomUUID();
		await db.insert(users).values({ id: ola, username: ola, usernameKey: ola, name: 'Ola', passwordHash: 'x' });
		const cache = new SoundCache(100);
		await cache.write('paid', silence(40), ola);
		await lastUsed('paid', 1);
		await cache.write('free', silence(40));
		await lastUsed('free', 2);
		await cache.write('new', silence(40), ola);
		expect(await names()).toEqual(['new', 'paid']);
	});

	it('counts what is there from before, and the same sound once', async () => {
		await new SoundCache(100).write('old', silence(40));
		await lastUsed('old', 1);
		const cache = new SoundCache(100);
		await Promise.all([cache.write('new', silence(40)), cache.write('new', silence(40))]);
		await cache.write('new', silence(40));
		expect(await names()).toEqual(['new', 'old']);
		await cache.write('newer', silence(40));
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
