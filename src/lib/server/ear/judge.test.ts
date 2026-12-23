import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { azureKey, startFakeAzure } from '../../../test/fake-azure.ts';
import { recordingOf } from '../../../test/recording.ts';
import { closeDb, db, migrate } from '../db.ts';
import { apiKeys, pronunciation, purchases, users } from '../schema.ts';
import { createUser } from '../users.ts';
import { spentThisMonth } from '../voice/costs.ts';
import {
	canJudge,
	connectAzure,
	getPronunciation,
	judge,
	listenedThisMonth,
	removeAzure,
	setPronunciation
} from './judge.ts';

let azure: Awaited<ReturnType<typeof startFakeAzure>>;
let sam: string;
const SECRET = 'said something private';

const newUser = async (name: string) => {
	const user = await createUser(name, 'good-password');
	if (!user) throw new Error('username taken');
	return user.id;
};
const connect = (userId: string, trouble?: string) =>
	connectAzure(userId, { key: azureKey(trouble), region: 'westeurope' });
const say = (userId = sam, seconds = 1, text = 'Hola', language = 'es') =>
	judge(userId, { language, text, recording: recordingOf(seconds) });

beforeAll(async () => {
	await migrate();
	azure = await startFakeAzure();
	vi.stubEnv('AZURE_SPEECH_URL', azure.url);
	vi.stubEnv('TONGUETIED_SECRET', 'only for tests, and long enough to count');
});
beforeEach(async () => {
	const log = vi.spyOn(console, 'error').mockImplementation(() => {});
	Object.assign(azure, { troubles: {}, answer: null, until: Promise.resolve() });
	azure.asked.length = 0;
	azure.revoked.clear();
	await db.delete(users);
	sam = await newUser('Sam');
	return () => log.mockRestore();
});
afterAll(async () => {
	vi.unstubAllEnvs();
	await azure.close();
	await closeDb();
});

it('is off until somebody wants it', async () => {
	expect(await getPronunciation(sam)).toMatchObject({ judge: 'off', azure: null, problem: null });
	expect(await canJudge(sam, 'es')).toBe(false);
	expect(await say()).toEqual({ kind: 'unheard', why: 'down' });
	// Without a key there is nobody, whatever the settings say.
	await setPronunciation(sam, { judge: 'azure' });
	expect(await canJudge(sam, 'es')).toBe(false);
	expect(await say()).toEqual({ kind: 'unheard', why: 'key' });
	expect(azure.asked).toEqual([]);
});

describe('a key', () => {
	it('is kept encrypted, once it works', async () => {
		await connect(sam);
		const [row] = await db.select().from(apiKeys);
		expect(row).toMatchObject({ provider: 'azure' });
		expect(row?.sealed.toString('latin1')).not.toContain(azureKey());
		expect(await getPronunciation(sam)).toMatchObject({
			...{ judge: 'azure', azure: { key: azureKey(), region: 'westeurope' } }
		});
		expect([await canJudge(sam, 'es'), await canJudge(sam, 'pl')]).toEqual([true, true]);
		// Azure does not know how Czech is said.
		expect(await canJudge(sam, 'cs')).toBe(false);
		expect(azure.asked).toEqual([]);
	});

	it('is not kept if it is none, and the old one stays', async () => {
		await expect(connect(sam, 'unknown')).rejects.toMatchObject({ failure: 'key' });
		expect((await getPronunciation(sam)).azure).toBeNull();
		await connect(sam);
		await expect(connect(sam, 'region')).rejects.toMatchObject({ failure: 'key' });
		expect((await getPronunciation(sam)).azure?.key).toBe(azureKey());
	});

	it('goes for good, and nobody listens any more', async () => {
		await connect(sam);
		await setPronunciation(sam, { judge: 'azure', monthLimit: 7 });
		await removeAzure(sam);
		expect(await db.select().from(apiKeys)).toEqual([]);
		expect(await getPronunciation(sam)).toMatchObject({ judge: 'off', azure: null, monthLimit: 7 });
		expect(await say()).toMatchObject({ kind: 'unheard' });
		expect(azure.asked).toEqual([]);
	});

	it('has to be entered again when it cannot be read any more', async () => {
		await connect(sam);
		vi.stubEnv('TONGUETIED_SECRET', 'another one, also long enough to count');
		expect((await getPronunciation(sam)).azure).toEqual({ key: null, region: 'westeurope' });
		expect(await canJudge(sam, 'es')).toBe(false);
		expect(await say()).toEqual({ kind: 'unheard', why: 'key' });
		vi.stubEnv('TONGUETIED_SECRET', 'only for tests, and long enough to count');
	});

	it('is only used for whose it is', async () => {
		const ola = await newUser('Ola');
		await Promise.all([connect(sam), connect(ola, 'ola')]);
		await say(ola, 3);
		expect(azure.asked.map(({ key }) => key)).toEqual([azureKey('ola')]);
		expect([await listenedThisMonth(sam), await listenedThisMonth(ola)]).toEqual([0, 3]);
	});
});

describe('a recording', () => {
	it('is judged', async () => {
		await connect(sam);
		azure.troubles = { perro: { score: 30, sounds: [{ score: 5 }] } };
		expect(await say(sam, 1, 'Un perro')).toMatchObject({
			words: [
				{ word: 'Un', verdict: 'fine' },
				{ word: 'perro', verdict: 'off' }
			]
		});
	});

	it('is not sent when there is nothing to judge', async () => {
		await connect(sam);
		const ask = async (recording: Uint8Array, text = 'Hola') => {
			const judgement = await judge(sam, { language: 'es', text, recording });
			return judgement.kind === 'unheard' && judgement.why;
		};
		expect(await ask(recordingOf(1, 0))).toBe('quiet');
		expect(await ask(recordingOf(0.1))).toBe('short');
		expect(await ask(recordingOf(31))).toBe('other');
		expect(await ask(new Uint8Array(99))).toBe('other');
		expect(await ask(recordingOf(1), '…')).toBe('other');
		expect(await ask(recordingOf(1), 'a'.repeat(501))).toBe('other');
		expect(azure.asked).toEqual([]);
		expect(await listenedThisMonth(sam)).toBe(0);
	});

	it('leaves no trace in the log, whatever happens', async () => {
		await connect(sam, 'broken');
		await say(sam, 1, SECRET);
		await connect(sam);
		azure.answer = { RecognitionStatus: 'Success', DisplayText: SECRET };
		await say(sam, 1, SECRET);
		const { calls } = vi.mocked(console.error).mock;
		expect(calls).toHaveLength(2);
		expect(JSON.stringify(calls)).not.toContain(SECRET);
		expect(JSON.stringify(calls)).not.toContain(azureKey());
	});
});

describe('the limit', () => {
	it('counts what Azure has listened to, apart from the dollars for voices', async () => {
		await connect(sam);
		await say(sam, 1.2);
		await say(sam, 3);
		expect(await listenedThisMonth(sam)).toBe(5);
		expect(await spentThisMonth(sam)).toBe(0);
	});

	it('is not gone over, also by many at once', async () => {
		await connect(sam);
		await setPronunciation(sam, { judge: 'azure', monthLimit: 1 });
		const all = await Promise.all([1, 2, 3].map(() => say(sam, 25)));
		expect(all.filter(({ kind }) => kind === 'heard')).toHaveLength(2);
		expect(all.filter((one) => one.kind === 'unheard' && one.why === 'limit')).toHaveLength(1);
		expect(await listenedThisMonth(sam)).toBe(50);
		// Other months do not matter.
		await db.update(purchases).set({ day: '2020-01-31' });
		expect(await say(sam, 25)).toMatchObject({ kind: 'heard' });
	});

	it.each([
		['quota', 'limit', 'quota'],
		['revoked', 'key', 'key'],
		['busy', 'busy', null],
		['broken', 'down', null]
	])('does not count what was refused: %s', async (trouble, why, problem) => {
		await connect(sam, trouble);
		if (trouble === 'revoked') azure.revoked.add(azureKey(trouble));
		expect(await say()).toEqual({ kind: 'unheard', why });
		expect(await listenedThisMonth(sam)).toBe(0);
		expect((await getPronunciation(sam)).problem).toBe(problem);
		const { length } = azure.asked;
		expect(await say()).toEqual({ kind: 'unheard', why });
		// Whoever would only refuse again is left alone for a while.
		expect(azure.asked.length - length).toBe(trouble === 'busy' ? 1 : 0);
		await connect(sam, 'new');
		expect(await say()).toMatchObject({ kind: 'heard' });
		expect((await getPronunciation(sam)).problem).toBeNull();
	});

	it('counts an answer that makes no sense, as they have listened', async () => {
		await connect(sam);
		azure.answer = '<html>';
		expect(await say()).toEqual({ kind: 'unheard', why: 'down' });
		expect(await listenedThisMonth(sam)).toBe(1);
	});
});

it('goes with the account', async () => {
	await connect(sam);
	await db.delete(users).where(eq(users.id, sam));
	expect(await db.select().from(pronunciation)).toEqual([]);
	expect(await db.select().from(apiKeys)).toEqual([]);
});

describe('a word that is easily mixed up', () => {
	const mixUps = async () => ({ habits: [], said: () => ['cli', 'li'] });
	const sayGli = (seconds = 1) =>
		judge(sam, { language: 'it', text: 'gli', recording: recordingOf(seconds), mixUps });
	it('is held against what it may have been instead', async () => {
		await connect(sam);
		azure.troubles = { gli: { score: 88 }, cli: { score: 97 }, li: { score: 40 } };
		expect(await sayGli(2)).toMatchObject({ words: [{ word: 'gli', verdict: 'off', like: 'cli' }] });
		expect(await listenedThisMonth(sam)).toBe(6);
	});
	it('stays as it was when it is the one that fits', async () => {
		await connect(sam);
		azure.troubles = { gli: { score: 90 }, cli: { score: 30 }, li: { score: 30 } };
		expect(await sayGli()).toMatchObject({ words: [{ verdict: 'fine' }] });
		expect(azure.asked).toHaveLength(3);
	});
	it('is no longer in doubt then', async () => {
		await connect(sam);
		azure.troubles = { gli: { score: 55 }, cli: { score: 20 }, li: { score: 20 } };
		expect(await sayGli()).toMatchObject({ words: [{ verdict: 'fine', sounds: [] }] });
	});
	it('is judged by itself while nobody knows what it is mixed up with', async () => {
		await connect(sam);
		azure.troubles = { foglio: { score: 88 } };
		expect(await say(sam, 1, 'foglio', 'it')).toMatchObject({ words: [{ verdict: 'fine' }] });
		expect(azure.asked).toHaveLength(1);
	});
	it('keeps the first answer when there are no minutes left to ask again', async () => {
		await connect(sam);
		await setPronunciation(sam, { judge: 'azure', monthLimit: 1 });
		await db.insert(purchases).values({ userId: sam, purpose: 'pronunciation', model: 'azure', day: new Date().toISOString().slice(0, 10), calls: 1, characters: 0, seconds: 58 });
		azure.troubles = { cli: { score: 100 }, gli: { score: 70 } };
		expect(await sayGli(2)).toMatchObject({ words: [{ verdict: 'fine' }] });
		expect(azure.asked).toHaveLength(1);
	});
});
