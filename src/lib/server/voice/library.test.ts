import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { GOOD_KEY, LIBRARY, startFakeElevenLabs, VOICES } from '../../../test/fake-elevenlabs.ts';
import { closeDb, db, migrate } from '../db.ts';
import { users } from '../schema.ts';
import { LIBRARY_SHOWN, offerVoices, sampleOf, takeVoice } from './library.ts';
import { getAccount, getNatural, saveKey } from './natural.ts';

let natural: Awaited<ReturnType<typeof startFakeElevenLabs>>;
beforeAll(async () => {
	await migrate();
	natural = await startFakeElevenLabs();
});
afterAll(async () => {
	vi.unstubAllEnvs();
	await Promise.all([natural.close(), closeDb()]);
});
beforeEach(() => {
	vi.stubEnv('ELEVENLABS_URL', natural.url);
	vi.stubEnv('TONGUETIED_SECRET', 'only for tests, and long enough to count');
	natural.asked.length = natural.added.length = natural.leaked.length = 0;
	natural.voices = VOICES;
	natural.library = LIBRARY;
});

async function somebody(key = GOOD_KEY) {
	const username = randomUUID();
	const values = { username, usernameKey: username, name: 'x', passwordHash: 'x' };
	const [user] = await db.insert(users).values(values).returning({ id: users.id });
	await saveKey(user!.id, key, 'es');
	return { id: user!.id, natural: (await getNatural(user!.id))! };
}
const CARMEN = 'Carmen0000000000';

it('shows a few who speak the language at home, and nothing that costs more', async () => {
	const ola = await somebody();
	const women = await offerVoices(ola.id, ola.natural, 'es', 'other-woman');
	expect(women).toHaveLength(LIBRARY_SHOWN);
	expect(women.map(({ name }) => name)).toEqual(['Carmen', 'Elena', 'Ines', 'Julia', 'Olga', 'Paula']);
	expect(women[0]).toMatchObject({ about: 'very calm, standard', language: 'es' });
	expect((await offerVoices(ola.id, ola.natural, 'es', 'man')).map(({ name }) => name)).toEqual(['Andres', 'Diego']);
	expect(await offerVoices(ola.id, ola.natural, 'pl', 'man')).toEqual([]);
	natural.asked.length = 0;
	await offerVoices(ola.id, ola.natural, 'es', 'woman');
	expect(natural.asked).toEqual([]);
});

it('shows those last who speak like one region', async () => {
	const ola = await somebody();
	const [first, ...others] = LIBRARY;
	natural.library = [{ ...Object(first), accent: 'andalusian' }, ...others];
	const women = await offerVoices(ola.id, ola.natural, 'es', 'woman');
	expect(women.map(({ isRegional }) => isRegional)).not.toContain(true);
	expect(women.some(({ id }) => id === Object(first).voice_id)).toBe(false);
});

it('lets them hear what they were shown and nothing else, without the key', async () => {
	const [ola, jan] = [await somebody(), await somebody()];
	expect(sampleOf(ola.id, CARMEN)).toBeNull();
	await offerVoices(ola.id, ola.natural, 'es', 'woman');
	expect(String(await sampleOf(ola.id, CARMEN))).toContain('sample of Carmen');
	expect(sampleOf(jan.id, CARMEN)).toBeNull();
	expect(natural.leaked).toEqual([]);
	// It is there for the next part of it.
	await sampleOf(ola.id, CARMEN);
	expect(natural.asked.filter((one) => one.includes('samples'))).toHaveLength(1);
	await expect(sampleOf(ola.id, 'Olga0000000000')).rejects.toThrow();
});

it('opens no samples in the network of the server', async () => {
	const ola = await somebody();
	natural.library = ['http://127.0.0.1:1/x.mp3', 'https://127.0.0.1/x.mp3', 'http://example.com/x.mp3', 'nothing'].map(
		(preview_url, index) => ({ ...LIBRARY[index], preview_url })
	);
	const offered = await offerVoices(ola.id, ola.natural, 'es', 'woman');
	// Neither what is no address nor what is not encrypted.
	expect(offered.map(({ name }) => name)).toEqual(['Elena']);
	await expect(sampleOf(ola.id, offered[0]!.id)).rejects.toThrow('address');
});

it('adds only what they tap, and reads with it from then on', async () => {
	const ola = await somebody();
	await offerVoices(ola.id, ola.natural, 'es', 'other-woman');
	expect(natural.added).toEqual([]);
	expect(await takeVoice(ola.id, 'es', 'other-woman', 'Somebody0000000000')).toBe(false);
	// Shown as a woman, and not in this language.
	expect(await takeVoice(ola.id, 'es', 'man', CARMEN)).toBe(false);
	expect(await takeVoice(ola.id, 'it', 'woman', CARMEN)).toBe(false);
	expect(natural.added).toEqual([]);

	expect(await takeVoice(ola.id, 'es', 'other-woman', CARMEN)).toBe(true);
	expect(natural.added).toEqual([{ owner: 'ownerCarmen0000', id: CARMEN, name: 'Carmen' }]);
	const after = (await getNatural(ola.id))!;
	expect(after.casts.es).toMatchObject({
		...{ woman: { name: 'Lucía' }, 'other-woman': { id: CARMEN, name: 'Carmen', language: 'es' } }
	});
	expect((await getAccount(ola.id, after))?.voices.some(({ id }) => id === CARMEN)).toBe(true);
	// It stays when the account is read again, which does not say what language it speaks.
	await saveKey(ola.id, GOOD_KEY, 'es');
	expect((await getNatural(ola.id))?.casts.es?.['other-woman']).toEqual({ id: CARMEN, name: 'Carmen', language: 'es' });
	expect((await offerVoices(ola.id, after, 'es', 'woman')).map(({ name }) => name)).not.toContain('Carmen');
});

it('changes nothing when the key or the plan does not allow it', async () => {
	for (const [key, failure] of [['sk_test_no_adding__', 'permission'], ['sk_test_free_plan__', 'refused']] as const) {
		const ola = await somebody(key);
		await offerVoices(ola.id, ola.natural, 'es', 'other-woman');
		await expect(takeVoice(ola.id, 'es', 'other-woman', CARMEN)).rejects.toMatchObject({ failure });
		expect((await getNatural(ola.id))?.casts).toEqual(ola.natural.casts);
	}
	const jan = await somebody('sk_test_no_library_');
	await expect(offerVoices(jan.id, jan.natural, 'es', 'woman')).rejects.toMatchObject({ failure: 'permission' });
});
