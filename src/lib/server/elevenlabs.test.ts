import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { text } from 'node:stream/consumers';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { GOOD_KEY, startFakeElevenLabs, VOICES } from '../../test/fake-elevenlabs.ts';
import { ElevenLabsError, getBalance, hear, isKey, listVoices, speak, speakWithTimes } from './elevenlabs.ts';

let fake: Awaited<ReturnType<typeof startFakeElevenLabs>>;
beforeAll(async () => {
	fake = await startFakeElevenLabs();
});
beforeEach(() => {
	vi.stubEnv('ELEVENLABS_URL', fake.url);
	fake.asked.length = fake.said.length = fake.heard.length = fake.most = 0;
	fake.voices = VOICES;
	fake.until = Promise.resolve();
});
afterAll(async () => {
	vi.unstubAllEnvs();
	await fake.close();
});

const line = { text: '¿Qué tal?', language: 'es', voice: 'Lucia0000000000', model: 'eleven_v4' };
const failureOf = async (work: Promise<unknown>) => {
	const error = await work.then(() => null, (error: unknown) => error);
	if (!(error instanceof ElevenLabsError)) throw new Error('It should have failed', { cause: error });
	return error;
};

it('lists the voices of an account', async () => {
	const voices = await listVoices(GOOD_KEY);
	expect(voices).toHaveLength(6);
	expect(voices[0]).toEqual({
		...{ id: 'Rachel0000000000', name: 'Rachel', gender: 'female', language: 'en' },
		...{ verified: [], isLeaving: true }
	});
	expect(voices[1]).toMatchObject({ gender: 'male', verified: ['es'], isLeaving: false });
	expect(voices[5]?.gender).toBeNull();
});

it('is not put off by voices that say little about themselves', async () => {
	fake.voices = [{ voice_id: 'Plain00000' }, { voice_id: '../x' }, { name: 'No id' }, { voice_id: 'Odd0000000', labels: null, verified_languages: null, sharing: null }];
	expect((await listVoices(GOOD_KEY)).map(({ id, name }) => [id, name])).toEqual([
		['Plain00000', 'Plain00000'],
		['Odd0000000', 'Odd0000000']
	]);
});

it('reads aloud', async () => {
	expect(await text(await speak(GOOD_KEY, line))).toContain('Lucia: ¿Qué tal?');
	expect(fake.said).toEqual([{ ...line, key: GOOD_KEY }]);
});

it('reads aloud and says when', async () => {
	const { sound, characters, starts } = await speakWithTimes(GOOD_KEY, line);
	expect(String(sound)).toContain('Lucia: ¿Qué tal?');
	expect(characters.join('')).toBe(line.text);
	expect(starts.slice(0, 3)).toEqual([0, 0.1, 0.2]);
	fake.tellsTimes = false;
	const error = await failureOf(speakWithTimes(GOOD_KEY, line));
	expect(error).toMatchObject({ failure: 'failed', mayBePaid: false });
	fake.tellsTimes = true;
});

it('writes down what was said, and as it was said', async () => {
	const audio = new Blob([new Uint8Array(300)], { type: 'audio/webm' });
	const { text, words, seconds } = await hear(GOOD_KEY, { audio, language: 'es', model: 'scribe_v3' });
	expect({ text, seconds }).toEqual({ text: 'Yo sabo', seconds: 1.5 });
	expect(words.map(({ text, logprob }) => [text, logprob])).toEqual([['Yo', -0.1], ['sabo', -0.1]]);
	expect(fake.heard).toEqual([
		{
			...{ model_id: 'scribe_v3', language_code: 'es', no_verbatim: 'false', tag_audio_events: 'false' },
			...{ timestamps_granularity: 'word', diarize: 'false', numbers_format: 'words', file: '300 bytes' }
		}
	]);
});

it('knows what is left, or that it does not know', async () => {
	expect(await getBalance(GOOD_KEY)).toEqual({ left: 8200, of: 10_000, renewsAt: new Date(1_800_000_000_000) });
	expect(await getBalance('sk_test_no_balance')).toBeNull();
});

it('tells apart what can go wrong, once, and never says the key', async () => {
	const expected = {
		sk_test_unknown_key: 'key',
		sk_test_no_reading_: 'permission',
		sk_test_no_credits_: 'credits',
		sk_test_old_credits: 'credits',
		sk_test_free_plan__: 'refused',
		sk_test_busy_______: 'busy',
		sk_test_broken_____: 'unreachable'
	};
	for (const [key, failure] of Object.entries(expected)) {
		const error = await failureOf(speak(key, line));
		expect([key, error.failure, error.mayBePaid]).toEqual([key, failure, false]);
		expect(`${error.stack}`).not.toContain(key);
		expect(error.stack).not.toContain('Qué');
	}
	expect(fake.said).toHaveLength(Object.keys(expected).length - 1);
	expect((await failureOf(listVoices('sk_test_no_voices'))).failure).toBe('permission');
});

it('never sends what cannot be a key', async () => {
	for (const key of ['', 'sk_short', 'sk_test_with\nnew line', 'sk_test_zażółć_gęślą', 'x'.repeat(300)]) {
		expect(isKey(key)).toBe(false);
		const error = await failureOf(listVoices(key));
		expect(error.failure).toBe('key');
		if (key) expect(error.message).not.toContain(key);
	}
	expect(fake.asked).toEqual([]);
});

it('does not follow anybody who sends the key elsewhere', async () => {
	const server = createServer((_, response) => response.writeHead(307, { Location: `${fake.url}/v2/voices` }).end());
	await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
	vi.stubEnv('ELEVENLABS_URL', `http://127.0.0.1:${(server.address() as AddressInfo).port}`);
	expect((await failureOf(listVoices(GOOD_KEY))).failure).toBe('unreachable');
	expect(fake.asked).toEqual([]);
	await new Promise((resolve) => server.close(resolve));
	const error = await failureOf(speak(GOOD_KEY, line));
	expect(error).toMatchObject({ failure: 'unreachable', mayBePaid: false });
	expect(error.message).toContain('ECONNREFUSED');
});

it('asks for two things at a time with one key, and makes room again', async () => {
	let go = () => {};
	fake.until = new Promise<void>((resolve) => (go = resolve));
	const all = Array.from({ length: 22 }, () => speak(GOOD_KEY, line).then(text));
	const tooMany = failureOf(speak(GOOD_KEY, line));
	expect((await tooMany).failure).toBe('busy');
	const other = speak('sk_test_somebody_else', line).then(text);
	await vi.waitFor(() => expect(fake.said).toHaveLength(3));
	go();
	await Promise.all([...all, other]);
	expect(fake.most).toBe(3);
	// Whoever does not want it any more does not keep others waiting.
	for (let index = 0; index < 5; index++) await (await speak(GOOD_KEY, line)).cancel();
	for (let index = 0; index < 5; index++) await failureOf(speak('sk_test_no_credits_', line));
});
