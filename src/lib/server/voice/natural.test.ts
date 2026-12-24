import { createHash, randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { GOOD_KEY, startFakeElevenLabs, VOICES } from '../../../test/fake-elevenlabs.ts';
import { startFakeVoice } from '../../../test/fake-voice.ts';
import { closeDb, db, migrate } from '../db.ts';
import type { AccountVoice } from '../elevenlabs.ts';
import { apiKeys, naturalVoices, purchases, sounds, users } from '../schema.ts';
import { seal } from '../secrets.ts';
import { answerWith } from './answer.ts';
import { castFor, narratorOf } from './cast.ts';
import { costOf, giveBack, reserve, spentThisMonth } from './costs.ts';
import { Flow } from './flow.ts';
import { costOfAnHour } from './hearing.ts';
import {
	buy,
	getAccount,
	getNatural,
	markTold,
	modelOf,
	offerFor,
	removeKey,
	saveKey,
	setNatural,
	startsOf,
	takesTones
} from './natural.ts';
import { getVoice, prepareSounds, soundOf } from './voice.ts';

let natural: Awaited<ReturnType<typeof startFakeElevenLabs>>;
let local: Awaited<ReturnType<typeof startFakeVoice>>;
const log = vi.spyOn(console, 'error');

beforeAll(async () => {
	await migrate();
	[natural, local] = await Promise.all([startFakeElevenLabs(), startFakeVoice()]);
});
afterAll(async () => {
	vi.unstubAllEnvs();
	await Promise.all([natural.close(), local.close(), closeDb()]);
});
beforeEach(async () => {
	vi.stubEnv('ELEVENLABS_URL', natural.url);
	vi.stubEnv('VOICE_URL', local.url);
	vi.stubEnv('TONGUETIED_SECRET', 'only for tests, and long enough to count');
	natural.said.length = natural.asked.length = local.heard.length = 0;
	natural.voices = VOICES;
	natural.tellsTimes = true;
	natural.until = natural.rest = Promise.resolve();
	log.mockReset().mockImplementation(() => {});
	await db.delete(sounds);
});

async function somebody(key?: string) {
	const username = randomUUID();
	const [user] = await db
		.insert(users)
		.values({ username, usernameKey: username, name: 'x', passwordHash: 'x' })
		.returning({ id: users.id });
	if (key) await saveKey(user!.id, key, 'es');
	return user!.id;
}
const line = (text: string, more = {}) => ({ text, language: 'es', ...more });
/** Who has read what, as the fakes write it into their sounds. */
async function hear(userId: string, text: string, more = {}, mayBuy = true) {
	const heard = await soundOf(userId, line(text, more), mayBuy);
	return typeof heard === 'string' ? heard : String(heard.sound.subarray(10, 10 + (heard.sound[9] ?? 0)));
}
const settings = { quality: 'best' as const, monthLimit: 2, language: 'es', cast: null };
const problemOf = async (userId: string) => (await getNatural(userId))?.problem;

describe('a key', () => {
	it('is kept so that nobody else can read it, and finds voices', async () => {
		const ola = await somebody(GOOD_KEY);
		const [row] = await db.select().from(apiKeys).where(eq(apiKeys.userId, ola));
		expect(row?.sealed.includes(GOOD_KEY)).toBe(false);
		expect(await getNatural(ola)).toMatchObject({
			...{ key: GOOD_KEY, quality: 'best', monthLimit: 2, problem: null },
			casts: {
				es: {
					woman: { id: 'Lucia0000000000', name: 'Lucía' },
					man: { id: 'Pablo0000000000', name: 'Pablo' }
				}
			}
		});
		// Nothing of this was paid for.
		expect(natural.said).toEqual([]);
		expect(log).not.toHaveBeenCalled();
	});

	it('is of no use to somebody else, even inside of the database', async () => {
		const [ola, jan] = [await somebody(GOOD_KEY), await somebody('sk_test_of_another_one')];
		const [row] = await db.select().from(apiKeys).where(eq(apiKeys.userId, ola));
		await db.update(apiKeys).set({ sealed: row!.sealed }).where(eq(apiKeys.userId, jan));
		expect((await getNatural(jan))?.key).toBeNull();
		expect(await hear(jan, 'Hola')).toBe('woman: Hola');
		expect(natural.said).toEqual([]);
	});

	it('has to be entered again when the secret of the server has changed', async () => {
		const ola = await somebody(GOOD_KEY);
		vi.stubEnv('TONGUETIED_SECRET', 'another one, also long enough to count');
		expect(await getNatural(ola)).toMatchObject({ key: null });
		expect(await getVoice(ola)).toMatchObject({ isNatural: false, problem: null });
		expect(await hear(ola, 'Hola')).toBe('woman: Hola');
		await saveKey(ola, GOOD_KEY, 'es');
		expect(await hear(ola, 'Hola')).toBe('Lucia: Hola');
	});

	it('is not kept if it does not work', async () => {
		const ola = await somebody();
		await expect(saveKey(ola, 'sk_test_unknown_key', 'es')).rejects.toMatchObject({ failure: 'key' });
		await expect(saveKey(ola, 'sk_test_no_voices__', 'es')).rejects.toMatchObject({ failure: 'permission' });
		expect(await getNatural(ola)).toBeNull();
		await saveKey(ola, 'sk_test_no_balance_', 'es');
		expect((await getAccount(ola, (await getNatural(ola))!))?.balance).toBeNull();
	});

	it('goes with the account, and the choices stay when only the key goes', async () => {
		const ola = await somebody(GOOD_KEY);
		await setNatural(ola, { ...settings, monthLimit: 7 });
		await removeKey(ola);
		expect(await getNatural(ola)).toBeNull();
		expect(await hear(ola, 'Hola')).toBe('woman: Hola');
		await saveKey(ola, GOOD_KEY, 'es');
		expect((await getNatural(ola))?.monthLimit).toBe(7);
		await hear(ola, 'Hola');
		await db.delete(users).where(eq(users.id, ola));
		for (const table of [apiKeys, naturalVoices, purchases, sounds])
			expect(await db.$count(table, eq(table.userId, ola))).toBe(0);
	});
});

describe('reading with a key', () => {
	it('pays for a line once', async () => {
		const ola = await somebody(GOOD_KEY);
		const twice = await Promise.all([hear(ola, 'Buenos días'), hear(ola, 'Buenos días')]);
		expect(twice).toEqual(Array(2).fill('Lucia: Buenos días'));
		expect(await hear(ola, 'Buenos días')).toBe('Lucia: Buenos días');
		expect(natural.said).toEqual([
			{ key: GOOD_KEY, voice: 'Lucia0000000000', text: 'Buenos días', model: 'eleven_v4', language: 'es' }
		]);
		expect(local.heard).toEqual([]);
		expect(await spentThisMonth(ola)).toBe(11 * 80);
		await hear(ola, 'Buenos días', { voice: 'man' });
		expect(natural.said).toHaveLength(2);
		expect(await db.$count(sounds, eq(sounds.userId, ola))).toBe(2);
	});

	it('says it as it is meant, and counts what that takes', async () => {
		const ola = await somebody(GOOD_KEY);
		const text = 'Dice: «Basta.»';
		expect(await takesTones(ola)).toBe(true);
		expect(await hear(ola, text, { tone: 'annoyed', toneAt: 5 })).toBe('Lucia: Dice: [annoyed] «Basta.»');
		expect(await spentThisMonth(ola)).toBe('Dice: [annoyed] «Basta.»'.length * 80);
		await hear(ola, text, { tone: 'annoyed', toneAt: 5 });
		expect(natural.said).toHaveLength(1);
		// Each is another sound.
		expect(await hear(ola, text, { tone: 'sad' })).toBe('Lucia: [sad] Dice: «Basta.»');
		expect(await hear(ola, text)).toBe(`Lucia: ${text}`);
		expect(natural.said).toHaveLength(3);
	});

	const wordsOf = async (userId: string, text: string, more = {}) => {
		const heard = await soundOf(userId, line(text, more));
		return typeof heard === 'string' ? heard : heard.words;
	};
	it('knows when every word is said, also the next time', async () => {
		const ola = await somebody(GOOD_KEY);
		for (let time = 0; time < 2; time++) expect(await wordsOf(ola, '¿Qué tal, Ana?')).toEqual([0, 0.5, 1]);
		expect(natural.said).toHaveLength(1);
		// "[sad] " is not one of the words.
		expect(await wordsOf(ola, 'No sé.', { tone: 'sad' })).toEqual([0.6, 0.9]);
	});

	it('makes do without that when a model cannot tell, and pays once', async () => {
		const ola = await somebody(GOOD_KEY);
		await setNatural(ola, { ...settings, quality: 'cheap' });
		natural.tellsTimes = false;
		expect(await wordsOf(ola, 'uno')).toBeNull();
		expect(await wordsOf(ola, 'dos')).toBeNull();
		expect(await hear(ola, 'dos')).toBe('Lucia: dos');
		// It is asked about once.
		expect(natural.asked.filter((one) => one.includes('with-timestamps'))).toHaveLength(1);
		expect(await spentThisMonth(ola)).toBe(6 * 40);
	});

	it('still has what was bought before there were tones', async () => {
		const ola = await somebody(GOOD_KEY);
		const parts = ['elevenlabs', ola, 'eleven_v4', 'es', 'Lucia0000000000', 'Hola'];
		const offer = await offerFor(ola, line('Hola'));
		expect(offer).toMatchObject({ key: createHash('sha256').update(JSON.stringify(parts)).digest('hex') });
	});

	it('never tells the built-in voice how to say something', async () => {
		const jan = await somebody();
		expect(await takesTones(jan)).toBe(false);
		const [plain, sad] = [await soundOf(jan, line('Hola')), await soundOf(jan, line('Hola', { tone: 'sad' }))];
		expect(sad).toEqual(plain);
		expect(JSON.stringify(local.heard)).not.toContain('sad');
		const ola = await somebody('sk_test_no_credits_');
		expect(await hear(ola, 'Hola', { tone: 'sad' })).toBe('woman: Hola');
		await setNatural(ola, { language: 'es', quality: 'off' });
		expect(await takesTones(ola)).toBe(false);
	});

	it('never costs anybody else anything', async () => {
		const [ola, jan] = [await somebody(GOOD_KEY), await somebody()];
		expect(await hear(jan, 'Hola')).toBe('woman: Hola');
		expect(natural.said).toEqual([]);
		expect(await hear(ola, 'Hola')).toBe('Lucia: Hola');
		// What she has paid for is not what he has chosen.
		expect(await hear(jan, 'Hola')).toBe('woman: Hola');
		expect(await getVoice(jan)).toMatchObject({ isNatural: false });
		expect(await spentThisMonth(jan)).toBe(0);
	});

	it('does not tell others what somebody has had read', async () => {
		const [ola, jan] = [await somebody(GOOD_KEY), await somebody(GOOD_KEY)];
		await hear(ola, 'Tengo miedo');
		expect(await soundOf(jan, line('Tengo miedo', { as: 'Lucia0000000000' }), false)).toBe('silent');
	});

	it('only reads with voices of the account', async () => {
		const ola = await somebody(GOOD_KEY);
		expect(await hear(ola, 'Hola', { as: 'Nobody00000000' })).toBe('silent');
		expect(natural.said).toEqual([]);
	});

	it('uses the cheaper model, or none', async () => {
		const ola = await somebody(GOOD_KEY);
		const before = await getVoice(ola);
		await setNatural(ola, { ...settings, quality: 'cheap' });
		await hear(ola, 'Hola');
		expect(natural.said[0]).toMatchObject({ model: 'eleven_v4_turbo', language: 'es' });
		expect(await spentThisMonth(ola)).toBe(4 * 40);
		const cheap = await getVoice(ola);
		expect(cheap.tag).not.toBe(before.tag);
		await setNatural(ola, { language: 'es', quality: 'off' });
		expect(await getNatural(ola)).toMatchObject({ monthLimit: settings.monthLimit });
		expect(await hear(ola, 'Hola')).toBe('woman: Hola');
		expect((await getVoice(ola)).tag).toBe((await getVoice(await somebody())).tag);
	});

	it('reads with the voices they have chosen, and lets the built-in one read for the others', async () => {
		const ola = await somebody(GOOD_KEY);
		await setNatural(ola, { ...settings, cast: { woman: { id: 'Marta0000000000', name: 'Marta' } } });
		expect(await hear(ola, 'Hola')).toBe('Marta: Hola');
		const his = await soundOf(ola, line('Hola', { voice: 'man' }));
		expect(his).toMatchObject({ isStandIn: false });
		expect(await hear(ola, 'Hola', { voice: 'man' })).toBe('man: Hola');
		expect(await hear(ola, 'Hola', { as: 'Rachel0000000000', purpose: 'trial' })).toBe('Rachel: Hola');
	});

	it('finds voices for another language when it is needed', async () => {
		const ola = await somebody(GOOD_KEY);
		expect(await hear(ola, 'Good morning', { language: 'en' })).toBe('Marta: Good morning');
		expect(Object.keys((await getNatural(ola))?.casts ?? {}).toSorted()).toEqual(['en', 'es']);
	});

	it('leaves a language to this computer that is nobody\'s own', async () => {
		const ola = await somebody(GOOD_KEY);
		expect(await hear(ola, 'Guten Tag', { language: 'de' })).toBe('woman: Guten Tag');
		expect((await getNatural(ola))?.casts.de).toEqual({});
		// As for one of several people for whom there is no voice.
		expect(await hear(ola, 'Hola', { voice: 'other-man' })).toBe('other-man: Hola');
		expect(natural.said).toEqual([]);
	});

	it('waits for voices in an account that has none', async () => {
		const ola = await somebody('sk_test_empty_account');
		expect(await hear(ola, 'Hola')).toBe('woman: Hola');
		expect(await soundOf(ola, line('Hola'))).toMatchObject({ isStandIn: true });
		expect(natural.said).toEqual([]);
	});

	it('buys nothing for a page that is not ours, and nothing ahead of time', async () => {
		const ola = await somebody(GOOD_KEY);
		expect(await hear(ola, 'Hola', {}, false)).toBe('woman: Hola');
		await prepareSounds(ola, [line('uno'), line('dos')]);
		expect(natural.said).toEqual([]);
		await hear(ola, 'Hola');
		expect(await hear(ola, 'Hola', {}, false)).toBe('Lucia: Hola');
	});
});

describe('when it does not work', () => {
	const troubles = {
		sk_test_no_credits_: 'credits',
		sk_test_no_reading_: 'permission',
		sk_test_free_plan__: 'refused',
		sk_test_busy_______: null,
		sk_test_broken_____: null
	};
	for (const [key, problem] of Object.entries(troubles))
		it(`has the built-in voice read: ${key}`, async () => {
			const ola = await somebody(key);
			expect(await soundOf(ola, line('Hola'))).toMatchObject({ isStandIn: true });
			// Players ask for the same sound several times.
			expect(await hear(ola, 'Hola')).toBe('woman: Hola');
			expect(natural.said).toHaveLength(1);
			expect(await spentThisMonth(ola)).toBe(0);
			expect(await problemOf(ola)).toBe(problem);
			expect((await getVoice(ola)).problem).toBe(problem);
			await markTold(ola);
			await hear(ola, 'Adiós');
			expect((await getVoice(ola)).problem).toBeNull();
			expect(JSON.stringify(log.mock.calls)).not.toContain(key);
			expect(JSON.stringify(log.mock.calls)).not.toContain('Hola');
		});

	it('stops asking with a key that must not read, until something changes', async () => {
		const ola = await somebody('sk_test_no_reading_');
		await hear(ola, 'Hola');
		expect(modelOf((await getNatural(ola))!)).toBeNull();
		await setNatural(ola, settings);
		expect(modelOf((await getNatural(ola))!)).toBe('eleven_v4');
		await saveKey(ola, GOOD_KEY, 'es');
		expect(await hear(ola, 'Hola')).toBe('Lucia: Hola');
	});

	it('still says that the credits are used up after another voice was chosen', async () => {
		const cast = { woman: { id: 'Marta0000000000', name: 'Marta' } };
		const ola = await somebody('sk_test_no_credits_');
		await hear(ola, 'Hola');
		await setNatural(ola, { language: 'es', cast });
		expect((await getVoice(ola)).problem).toBe('credits');
		const jan = await somebody('sk_test_no_reading_');
		await hear(jan, 'Hola');
		await setNatural(jan, { language: 'es', cast });
		expect((await getVoice(jan)).problem).toBeNull();
	});

	it('does not pretend that another voice is the one being tried out', async () => {
		expect(await hear(await somebody('sk_test_free_plan__'), 'Hola', { as: 'Lucia0000000000' })).toBe('silent');
	});

	it('does not wait for long, and still keeps what was paid for', async () => {
		const ola = await somebody(GOOD_KEY);
		let go = () => {};
		natural.until = new Promise<void>((resolve) => (go = resolve));
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
		const first = hear(ola, 'despacio');
		await vi.waitFor(() => expect(natural.said).toHaveLength(1));
		await vi.advanceTimersByTimeAsync(12_000);
		vi.useRealTimers();
		expect(await first).toBe('woman: despacio');
		go();
		const bought = async () => (await db.$count(sounds, eq(sounds.userId, ola))) === 1;
		await vi.waitFor(async () => expect(await bought()).toBe(true));
		// An iPhone asks for the rest of the same sound now, and must not get the end of another one.
		expect(await hear(ola, 'despacio')).toBe('woman: despacio');
		vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 31_000 });
		expect(await hear(ola, 'despacio')).toBe('Lucia: despacio');
		vi.useRealTimers();
		expect(natural.said).toHaveLength(1);
	});

	it('does not change its mind in the middle of a line when ElevenLabs answers again', async () => {
		const ola = await somebody(GOOD_KEY);
		const use = (key: string) =>
			db.update(apiKeys).set({ sealed: seal(key, { userId: ola, purpose: 'elevenlabs' }) }).where(eq(apiKeys.userId, ola));
		await use('sk_test_busy_0123456');
		await hear(ola, 'antes');
		expect(await hear(ola, 'ahora')).toBe('woman: ahora');
		await use(GOOD_KEY);
		const start = Date.now();
		vi.useFakeTimers({ toFake: ['Date'], now: start + 6000 });
		expect(await hear(ola, 'ahora')).toBe('woman: ahora');
		expect(await hear(ola, 'luego')).toBe('Lucia: luego');
		vi.setSystemTime(start + 31_000);
		expect(await hear(ola, 'ahora')).toBe('Lucia: ahora');
		vi.useRealTimers();
	});

	it('does not buy the same nothing again', async () => {
		const ola = await somebody(GOOD_KEY);
		expect(await hear(ola, 'nothing')).toBe('woman: nothing');
		await db.delete(sounds);
		expect(await hear(ola, 'nothing')).toBe('woman: nothing');
		expect(natural.said).toHaveLength(1);
		expect(await spentThisMonth(ola)).toBe(7 * 80);
	});

	it('plays what was paid for even if it cannot be kept', async () => {
		const ola = await somebody(GOOD_KEY);
		const offer = await offerFor(ola, line('perdido'));
		if (!offer || offer === 'unknown') throw new Error('no offer');
		const bought = await buy(offer, {
			read: async () => null,
			keep: () => Promise.reject(new Error('the disk is full'))
		});
		if (!bought || bought instanceof Flow) throw new Error('nothing to hear');
		expect(bought.sound.subarray(10).toString()).toContain('Lucia: perdido');
	});

	it('goes on without ElevenLabs, and still has what was paid for', async () => {
		const ola = await somebody(GOOD_KEY);
		await hear(ola, 'antes');
		vi.stubEnv('ELEVENLABS_URL', 'http://127.0.0.1:9');
		expect(await hear(ola, 'antes')).toBe('Lucia: antes');
		expect(await hear(ola, 'después')).toBe('woman: después');
		expect(await problemOf(ola)).toBeNull();
	});
});

describe('a line of a conversation', () => {
	const live = (text: string) => line(text, { isLive: true });
	/** What a browser gets, and which answer it was. */
	const ask = (userId: string, text: string, range?: string) => {
		const request = new Request('http://x', { headers: { 'sec-fetch-site': 'same-origin', ...(range && { range }) } });
		return answerWith(live(text), { userId, request, isKnown: false, caching: 'private' });
	};
	const wordsOf = async (response: Response) => Buffer.from(await response.arrayBuffer()).toString();
	const areKept = (userId: string, count: number) =>
		vi.waitFor(async () => expect(await db.$count(sounds, eq(sounds.userId, userId))).toBe(count));

	it('is read by the fast model and heard while it is still being made', async () => {
		const ola = await somebody(GOOD_KEY);
		const { promise, resolve } = Promise.withResolvers<void>();
		natural.rest = promise;
		const response = await ask(ola, 'Hola', 'bytes=0-');
		expect(response.status).toBe(200);
		expect(response.headers.get('content-length')).toBeNull();
		const reader = response.body!.getReader();
		expect(Buffer.from((await reader.read()).value!).toString()).toContain('Lucia: Hola');
		expect(natural.said).toMatchObject([{ text: 'Hola', model: 'eleven_v4_turbo' }]);
		expect(natural.asked.at(-1)).toMatch(/stream$/);
		expect(await db.$count(sounds)).toBe(0);
		resolve();
		await areKept(ola, 1);
		// Whatever is not said in a conversation keeps its voice and its times.
		await hear(ola, 'Hola');
		expect(natural.said.map(({ model }) => model)).toEqual(['eleven_v4_turbo', 'eleven_v4']);
		expect(natural.asked.at(-1)).toMatch(/with-timestamps$/);
	});

	it('is paid for once, however many ask for it, and whenever', async () => {
		const ola = await somebody(GOOD_KEY);
		const { promise, resolve } = Promise.withResolvers<void>();
		natural.rest = promise;
		const first = await ask(ola, 'Hola');
		const second = await ask(ola, 'Hola');
		// Safari wants to know first how long it is, so it gets it once it is whole.
		const safari = ask(ola, 'Hola', 'bytes=0-1');
		// Somebody who has left is no reason to throw away what is paid for.
		await (await ask(ola, 'Hola')).body!.cancel();
		resolve();
		expect(await wordsOf(first)).toBe(await wordsOf(second));
		const { status, headers } = await safari;
		expect([status, headers.get('content-length')]).toEqual([206, '2']);
		expect(headers.get('content-range')).toMatch(/^bytes 0-1\/\d{4}$/);
		await areKept(ola, 1);
		expect((await ask(ola, 'Hola')).headers.get('content-length')).toMatch(/^\d{4}$/);
		expect(natural.said).toHaveLength(1);
		expect(await spentThisMonth(ola)).toBe(costOf({ model: 'eleven_v4_turbo', characters: 4 }));
	});

	it('is not kept when it breaks off, and then the built-in voice reads it', async () => {
		const ola = await somebody(GOOD_KEY);
		const { promise, reject } = Promise.withResolvers<void>();
		natural.rest = promise;
		const response = await ask(ola, 'Hola');
		const whole = ask(ola, 'Hola', 'bytes=0-1');
		reject(new Error('gone'));
		await expect(response.arrayBuffer()).rejects.toThrow();
		expect((await whole).status).toBe(206);
		expect(await db.$count(sounds, eq(sounds.userId, ola))).toBe(0);
		expect(await wordsOf(await ask(ola, 'Hola'))).toContain('woman: Hola');
		expect(natural.said).toHaveLength(1);
	});

	it('comes from the built-in voice when it cannot be had', async () => {
		const ola = await somebody(GOOD_KEY);
		expect(await wordsOf(await ask(ola, 'nothing'))).toContain('woman: nothing');
		await setNatural(ola, { ...settings, monthLimit: 0 });
		expect(await wordsOf(await ask(ola, 'Hola'))).toContain('woman: Hola');
		expect(natural.said).toHaveLength(1);
		expect(await wordsOf(await ask(await somebody(), 'Hola'))).toContain('woman: Hola');
	});
});

describe('the limit', () => {
	const tenth = { purpose: 'reading', model: 'eleven_v4', characters: 2500 } as const;

	it('is never passed, not even by many at once', async () => {
		const ola = await somebody(GOOD_KEY);
		await setNatural(ola, { ...settings, monthLimit: 1 });
		const all = await Promise.all(Array.from({ length: 12 }, () => reserve(ola, tenth)));
		expect(all.filter(Boolean)).toHaveLength(5);
		expect(await spentThisMonth(ola)).toBe(1_000_000);
		expect(await hear(ola, 'Hola')).toBe('woman: Hola');
		expect(natural.said).toEqual([]);
		expect((await getVoice(ola)).problem).toBe('limit');
		// Said once, however often it happens.
		await markTold(ola);
		await hear(ola, 'Adiós');
		expect((await getVoice(ola)).problem).toBeNull();
		await setNatural(ola, { ...settings, monthLimit: 2 });
		expect(await hear(ola, 'Otra vez')).toBe('Lucia: Otra vez');
	});

	it('starts again with every month', async () => {
		const ola = await somebody(GOOD_KEY);
		await reserve(ola, tenth);
		await db.update(purchases).set({ day: '2026-01-31' }).where(eq(purchases.userId, ola));
		expect(await spentThisMonth(ola)).toBe(0);
	});

	it('counts what was bought by day and by what it was for', async () => {
		const ola = await somebody(GOOD_KEY);
		await hear(ola, 'uno');
		await hear(ola, 'dos', { purpose: 'recording' });
		await hear(ola, 'tres', { purpose: 'recording' });
		await reserve(ola, { purpose: 'hearing', model: 'scribe_v3', seconds: 9 });
		await giveBack(ola, { purpose: 'reading', model: 'eleven_v4', characters: 3 });
		const rows = await db.select().from(purchases).where(eq(purchases.userId, ola)).orderBy(purchases.purpose);
		expect(rows.map(({ purpose, calls, characters, seconds }) => [purpose, calls, characters, seconds])).toEqual([
			...[['reading', 0, 0, 0], ['recording', 2, 7, 0], ['hearing', 1, 0, 9]]
		]);
		expect(costOf({ model: 'scribe_v3', seconds: 3600 })).toBe(200_000);
		expect(costOf({ model: 'gone', characters: 10 })).toBe(800);
		expect(await reserve(await somebody(), tenth)).toBe(false);
	});

	it('knows about what an hour of talking costs', async () => {
		const natural = { ...(await getNatural(await somebody(GOOD_KEY)))!, problem: null };
		const costs = (['best', 'cheap', 'off'] as const).map((quality) => costOfAnHour({ ...natural, quality }) / 1_000_000);
		expect(costs).toEqual([0.9, 0.9, 0.2]);
	});
});

describe('a cast from before the app knew whose language is whose', () => {
	const strip = async (userId: string) => {
		const casts = { es: { woman: { id: 'Adam0000000000', name: 'Adam' }, man: { id: 'Pablo0000000000', name: 'Pablo' } } };
		await db.update(naturalVoices).set({ casts }).where(eq(naturalVoices.userId, userId));
	};

	it('has the right one read words from the first page on, and is asked about once', async () => {
		const ola = await somebody(GOOD_KEY);
		await strip(ola);
		expect(await getVoice(ola, 'es')).toMatchObject({ narrator: 'woman' });
		// Adam speaks English at home, so somebody else reads in his place.
		expect((await getNatural(ola))?.casts.es).toEqual({
			woman: { id: 'Lucia0000000000', name: 'Lucía', language: 'es' },
			man: { id: 'Pablo0000000000', name: 'Pablo', language: 'es' }
		});
		natural.asked.length = 0;
		expect(await getVoice(ola, 'es')).toMatchObject({ narrator: 'woman' });
		expect(natural.asked).toEqual([]);
	});

	it('does not keep a page waiting when nobody answers', async () => {
		// Kept without having been looked at, so that nothing is remembered about the account.
		const ola = await somebody();
		const sealed = seal(GOOD_KEY, { userId: ola, purpose: 'elevenlabs' });
		await db.insert(apiKeys).values({ userId: ola, provider: 'elevenlabs', sealed, createdAt: new Date() });
		await db.insert(naturalVoices).values({ userId: ola, quality: 'best' });
		await strip(ola);
		let answer = () => {};
		natural.until = new Promise<void>((resolve) => (answer = resolve));
		expect(await getVoice(ola, 'es')).toMatchObject({ narrator: 'woman' });
		// What comes too late for this page is there for the next one.
		answer();
		await vi.waitFor(async () => expect((await getNatural(ola))?.casts.es?.man?.language).toBe('es'));
		expect(await getVoice(ola, 'es')).toMatchObject({ narrator: 'woman' });
	});
});

describe('a voice with an accent', () => {
	const RACHEL = { id: 'Rachel0000000000', name: 'Rachel', language: 'en' };
	const have = (userId: string, cast: object) =>
		db.update(naturalVoices).set({ casts: { es: cast } }).where(eq(naturalVoices.userId, userId));

	it('reads no longer if nobody has picked it, and one of the language does', async () => {
		const ola = await somebody(GOOD_KEY);
		await have(ola, { woman: RACHEL });
		// Until a page has found somebody else, this computer reads.
		expect((await getNatural(ola))?.casts.es).toEqual({});
		expect(await hear(ola, 'Hola')).toBe('woman: Hola');
		await getVoice(ola, 'es');
		// Who was read by this computer before still is.
		expect((await getNatural(ola))?.casts.es).toEqual({ woman: { id: 'Lucia0000000000', name: 'Lucía', language: 'es' } });
		expect(await hear(ola, 'Hola')).toBe('Lucia: Hola');
	});

	it('leaves it to this computer when there is nobody else in the account', async () => {
		const ola = await somebody(GOOD_KEY);
		natural.voices = VOICES.filter(({ name }) => name === 'Rachel');
		await saveKey(ola, GOOD_KEY, 'es');
		await have(ola, { woman: RACHEL });
		await getVoice(ola, 'es');
		natural.asked.length = 0;
		// It is settled then, and not asked about on every page.
		expect(await getVoice(ola, 'es')).toMatchObject({ narrator: 'woman' });
		expect(natural.asked).toEqual([]);
	});

	it('stays with those who have picked it', async () => {
		const ola = await somebody(GOOD_KEY);
		await have(ola, { woman: { ...RACHEL, picked: true } });
		await getVoice(ola, 'es');
		expect(await hear(ola, 'Hola')).toBe('Rachel: Hola');
		// Also when they enter the key again.
		await saveKey(ola, GOOD_KEY, 'es');
		expect((await getNatural(ola))?.casts.es?.woman).toEqual({ ...RACHEL, picked: true });
	});
});

describe('narratorOf', () => {
	const one = (language: string) => ({ id: language, name: language, language });
	it('takes somebody whose own language it is', () => {
		expect(narratorOf({ woman: one('en'), man: one('it') }, 'it')).toBe('man');
		expect(narratorOf({ woman: one('it'), man: one('it') }, 'it')).toBe('woman');
	});
	it('stays with the woman when there is nobody, or nobody knows', () => {
		expect(narratorOf({ woman: one('en'), man: { id: 'a', name: 'A' } }, 'it')).toBe('woman');
		expect(narratorOf({}, 'it')).toBe('woman');
	});
});

describe('startsOf', () => {
	const said = (text: string) => ({ characters: [...text], starts: [...text].map((_, index) => index) });
	it('finds the words again', () => {
		expect(startsOf('[a little sad] Ya, ya', said('[a little sad] Ya, ya'))).toEqual([15, 19]);
		expect(startsOf('Hola 😀 Ana', said('Hola 😀 Ana'))).toEqual([0, 7]);
		expect(startsOf('Sin nada', { characters: [], starts: [] })).toBeNull();
		expect(startsOf('Son 20 euros', said('Son veinte euros'))).toBeNull();
	});
});

describe('castFor', () => {
	const voice = (id: string, more: Partial<AccountVoice> = {}): AccountVoice => ({
		...{ id, name: id.toUpperCase(), gender: 'female', language: 'en', verified: [], isLeaving: false },
		...more
	});
	const ids = (...all: Parameters<typeof castFor>) =>
		Object.fromEntries(Object.entries(castFor(...all)).map(([role, { id }]) => [role, id]));

	it('takes only those whose own language it is, and avoids those who leave', () => {
		const voices = [
			...[voice('old', { language: 'es', isLeaving: true }), voice('plain'), voice('checked', { verified: ['es-MX'] })],
			...[voice('native', { language: 'es-MX' }), voice('x', { gender: null })]
		];
		expect(ids(voices, 'es')).toEqual({ woman: 'native', 'other-woman': 'old' });
		expect(ids(voices, 'it')).toEqual({});
	});

	it('keeps what was chosen, as long as it is there', () => {
		const voices = [voice('a', { language: 'es' }), voice('b')];
		const chosen = { woman: { id: 'b', name: 'B', picked: true as const }, man: { id: 'gone', name: 'Gone' } };
		expect(ids(voices, 'es', chosen)).toEqual({ woman: 'b', 'other-woman': 'a' });
		// One with an accent only if they wanted it.
		expect(ids(voices, 'es', { woman: { id: 'b', name: 'B' } })).toEqual({ woman: 'a' });
		expect(ids([], 'es')).toEqual({});
	});
});
