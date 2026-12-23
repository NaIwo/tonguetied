import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { answerWith, azureKey, startFakeAzure, type Trouble } from '../../../test/fake-azure.ts';
import { recordingOf } from '../../../test/recording.ts';
import type { HeardWord, Judgement } from '../../pronunciation.ts';
import { assess, AzureError, isAzureKey, readAnswer, tryAccount } from './azure.ts';
import { readRecording, type Recorded } from './recording.ts';

let azure: Awaited<ReturnType<typeof startFakeAzure>>;
const recording = readRecording(recordingOf(1)) as Recorded;
const account = (trouble?: string) => ({ key: azureKey(trouble), region: 'westeurope' }) as const;
const say = (text: string, language = 'es', trouble?: string) =>
	assess(account(trouble), { language, text, recording });
const failureOf = (work: Promise<unknown>) =>
	work.then(
		() => null,
		(error) => (error instanceof AzureError ? error : Promise.reject(error))
	);

function wordsIn(judgement: Judgement) {
	if (judgement.kind !== 'heard') throw new Error(`nothing heard: ${judgement.why}`);
	return judgement.words;
}
const read = (text: string, said: ({ word: string } & Trouble)[], more = {}, language = 'es') =>
	readAnswer(JSON.stringify(answerWith(said, more)), text, language);
const verdicts = (words: HeardWord[]) => words.map(({ word, verdict }) => `${word}: ${verdict}`);

beforeAll(async () => {
	azure = await startFakeAzure();
	vi.stubEnv('AZURE_SPEECH_URL', azure.url);
});
beforeEach(() => {
	Object.assign(azure, { troubles: {}, answer: null, until: Promise.resolve(), most: 0 });
	azure.asked.length = 0;
});
afterAll(async () => {
	vi.unstubAllEnvs();
	await azure.close();
});

describe('what is asked', () => {
	it('is about every sound of the text, in the language', async () => {
		await say('¿Dónde está?');
		expect(azure.asked).toMatchObject([{ language: 'es-ES', bytes: recording.wav.length }]);
		expect(azure.asked[0]?.wanted).toEqual({
			...{ ReferenceText: '¿Dónde está?', GradingSystem: 'HundredMark', Granularity: 'Phoneme' },
			...{ Dimension: 'Comprehensive', EnableMiscue: 'True' }
		});
		await say('Hello', 'en');
		expect(azure.asked[1]).toMatchObject({ language: 'en-US', wanted: { PhonemeAlphabet: 'IPA' } });
	});

	it('goes one after another with one key, and only a few wait', async () => {
		let go = () => {};
		azure.until = new Promise<void>((resolve) => (go = resolve));
		const all = Array.from({ length: 6 }, () => failureOf(say('Hola')));
		const other = say('Hola', 'es', 'other');
		await vi.waitFor(() => expect(azure.asked).toHaveLength(2));
		go();
		await other;
		expect((await Promise.all(all)).map((error) => error?.failure)).toEqual([
			...[undefined, undefined, undefined, undefined],
			...['busy', 'busy']
		]);
		expect(azure.most).toBe(2);
	});

	it.each(['https://evil.example/', 'westeurope.evil.example#', 'constructor', ''])(
		'only goes to a region there is: %j',
		async (region) => {
			vi.stubEnv('AZURE_SPEECH_URL', '');
			const failure = await failureOf(tryAccount({ key: azureKey(), region: region as 'westeurope' }));
			vi.stubEnv('AZURE_SPEECH_URL', azure.url);
			expect(failure?.failure).toBe('key');
		}
	);

	it('knows what cannot be a key', () => {
		expect(isAzureKey(azureKey())).toBe(true);
		for (const text of ['', 'short', `${azureKey()}\r\nX: y`, `${azureKey()} `, 'ä'.repeat(32)])
			expect(isAzureKey(text)).toBe(false);
	});
});

describe('what goes wrong', () => {
	it.each([
		['unknown', 'key'],
		['region', 'key'],
		['quota', 'quota'],
		['busy', 'busy'],
		['broken', 'down']
	])('%s', async (trouble, failure) => {
		const error = await failureOf(say('Hola', 'es', trouble));
		expect(error).toMatchObject({ failure, mayBePaid: false });
		expect(`${error?.message}${error?.stack}`).not.toContain(azureKey(trouble));
	});

	it('tells a key from none without having anything judged', async () => {
		expect(await failureOf(tryAccount(account()))).toBeNull();
		expect(await failureOf(tryAccount(account('unknown')))).toMatchObject({ failure: 'key' });
		expect(azure.asked).toEqual([]);
	});

	it('may have cost something when it broke off, but not when nobody was there', async () => {
		const timeout = vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => {
			const slow = new AbortController();
			setTimeout(() => slow.abort(new DOMException('too slow', 'TimeoutError')), 50);
			return slow.signal;
		});
		let go = () => {};
		azure.until = new Promise<void>((resolve) => (go = resolve));
		expect(await failureOf(say('Hola'))).toMatchObject({ failure: 'down', mayBePaid: true });
		go();
		timeout.mockRestore();
		vi.stubEnv('AZURE_SPEECH_URL', 'http://127.0.0.1:59999');
		const error = await failureOf(say('Hola'));
		vi.stubEnv('AZURE_SPEECH_URL', azure.url);
		expect(error).toMatchObject({ failure: 'down', mayBePaid: false });
	});

	it.each([
		'',
		'<html>',
		'null',
		'[]',
		'{"RecognitionStatus":"Success"}',
		'{"RecognitionStatus":"Success","NBest":[{"Words":"x"}]}',
		'{"RecognitionStatus":"Success","NBest":[{"Words":[null,{"Word":3}]}]}',
		'{"RecognitionStatus":"Error"}',
		'{"RecognitionStatus":"constructor"}'
	])('is no verdict: %s', async (answer) => {
		expect(() => readAnswer(answer, 'Hola', 'es')).toThrow(AzureError);
	});

	it.each([
		['InitialSilenceTimeout', 'quiet'],
		['BabbleTimeout', 'other'],
		['NoMatch', 'other']
	])('%s is not their pronunciation', (RecognitionStatus, why) => {
		expect(readAnswer(JSON.stringify({ RecognitionStatus }), 'Hola', 'es')).toEqual({ kind: 'unheard', why });
	});

	it('does not judge what is another text', () => {
		const said = ['hola', 'qué', 'tal'].map((word) => ({ word, error: 'Omission' as const, score: 0 }));
		expect(read('Hola, ¿qué tal?', [...said, { word: 'adiós', error: 'Insertion' }])).toEqual({
			...{ kind: 'unheard', why: 'other' }
		});
	});
});

describe('the verdict', () => {
	it('says where a word is, in the text and in the recording', () => {
		const words = wordsIn(read('—¡Hola, Ana!', [{ word: 'hola' }, { word: 'ana' }]));
		expect(words).toEqual([
			{ word: 'Hola', start: 2, end: 6, from: 0, to: 400, verdict: 'fine', isMissing: false, sounds: [] },
			{ word: 'Ana', start: 8, end: 11, from: 500, to: 900, verdict: 'fine', isMissing: false, sounds: [] }
		]);
	});

	it('gives no score away', () => {
		const said = [{ word: 'hola', score: 33.3, sounds: [{ score: 11.1 }, { score: 44.4 }] }];
		expect(JSON.stringify(read('Hola', said))).not.toMatch(/score|33|11|44/i);
	});

	it('does not say what it heard where Azure does not tell', () => {
		const sounds = [{ score: 90 }, { score: 5 }, { score: 40 }];
		expect(wordsIn(read('perro', [{ word: 'perro', score: 45, sounds }]))).toMatchObject([
			{ verdict: 'off', sounds: [{ at: 1, sure: true }, { at: 2, sure: false }] }
		]);
		expect(JSON.stringify(read('perro', [{ word: 'perro', score: 45, sounds }]))).not.toMatch(/heard":"|expected/);
	});

	it('is a doubt as long as the word as a whole was good', () => {
		const sounds = [{ score: 90 }, { score: 5 }, { score: 95 }];
		expect(wordsIn(read('perro', [{ word: 'perro', score: 75, sounds }]))).toMatchObject([
			{ verdict: 'unsure', sounds: [{ at: 1, sure: false }] }
		]);
		// And the other way round.
		expect(verdicts(wordsIn(read('perro', [{ word: 'perro', score: 40 }])))).toEqual(['perro: unsure']);
	});

	it('names the other sound in English', () => {
		const think = (sound: { score: number; heard?: string }) =>
			wordsIn(read('think', [{ word: 'think', score: 80, sounds: [{ name: 'θ', ...sound }] }]))[0];
		expect(think({ score: 5, heard: 't' })).toMatchObject({
			...{ verdict: 'off', sounds: [{ at: 0, expected: 'θ', heard: 't', sure: true }] }
		});
		expect(think({ score: 40, heard: 't' })).toMatchObject({ verdict: 'unsure' });
		expect(think({ score: 5 })?.sounds).toEqual([{ at: 0, expected: 'θ', sure: false }]);
	});

	it('takes no other accent of English for a mistake', () => {
		const said = (word: string, name: string, heard: string) =>
			wordsIn(read(word, [{ word, score: 80, sounds: [{ name, score: 5, heard }] }]))[0]?.verdict;
		expect(said('hot', 'ɑ', 'ɒ')).toBe('fine');
		expect(said('water', 't', 'd')).toBe('fine');
		expect(said('bad', 'd', 't')).toBe('off');
		expect(said('ship', 'ɪ', 'i')).toBe('off');
	});

	it('is never sure when there is a lot of noise', () => {
		const said = [{ word: 'perro', score: 20, sounds: [{ score: 5 }] }];
		expect(verdicts(wordsIn(read('perro', said, { SNR: 4 })))).toEqual(['perro: unsure']);
	});

	it('knows what was left out, and leaves out what was added', () => {
		const said = [
			...[{ word: 'yo' }, { word: 'eh', error: 'Insertion' as const }, { word: 'no', error: 'Omission' as const }],
			...[{ word: 'vivo' }, { word: 'aquí' }]
		];
		const words = wordsIn(read('Yo no vivo aquí.', said));
		expect(words.map(({ word, isMissing }) => [word, isMissing])).toEqual([
			...[['Yo', false], ['no', true], ['vivo', false], ['aquí', false]]
		]);
		expect(words[1]).toMatchObject({ from: 0, to: 0, sounds: [] });
	});

	it('finds words that are written in another way', () => {
		const sounds = [{ score: 95 }, { score: 5 }];
		const said = [{ word: 'peut', sounds: [{ score: 95 }, { score: 95 }] }, { word: 'être', score: 30, sounds }];
		expect(wordsIn(read('Peut-être demain', [...said, { word: 'demain' }]))).toMatchObject([
			{ word: 'Peut-être', from: 0, to: 900, verdict: 'off', sounds: [{ at: 3, sure: true }] },
			{ word: 'demain', verdict: 'fine' }
		]);
		// Azure writes numbers out.
		const time = ['a', 'las', 'ocho', 'y', 'media'].map((word) => ({ word }));
		expect(verdicts(wordsIn(read('A las 8:30', time)))).toEqual(['A: fine', 'las: fine', '8:30: unsure']);
		const composed = wordsIn(read('él habló'.normalize('NFD'), [{ word: 'él' }, { word: 'habló' }]));
		expect(composed.map(({ verdict }) => verdict)).toEqual(['fine', 'fine']);
	});

	it('reads the other way Azure writes it, too', () => {
		const word = {
			...{ Word: 'hello', Offset: 7_500_000, Duration: 13_800_000 },
			PronunciationAssessment: { AccuracyScore: 99, ErrorType: 'None' },
			Phonemes: [
				{
					Phoneme: 'ɛ',
					PronunciationAssessment: { AccuracyScore: 7, NBestPhonemes: [{ Phoneme: 'i', Score: 100 }] }
				}
			]
		};
		const answer = JSON.stringify({ RecognitionStatus: 'Success', NBest: [{ Words: [word] }] });
		expect(wordsIn(readAnswer(answer, 'Hello.', 'en'))).toMatchObject([
			{ from: 750, to: 2130, verdict: 'off', sounds: [{ expected: 'ɛ', heard: 'i' }] }
		]);
	});

	it('knows the letters, and which two sounds were mixed up', () => {
		const sounds = [{ name: 'ʃ', score: 95 }, { name: 'i', score: 10, heard: 'ɪ' }, { name: 'p', score: 95 }];
		expect(wordsIn(read('A sheep', [{ word: 'a' }, { word: 'sheep', score: 30, sounds }], {}, 'en'))[1]?.sounds).toEqual([
			{ at: 1, expected: 'i', heard: 'ɪ', sure: true, contrast: 'en-ee-i', letters: { start: 2, end: 4 } }
		]);
		const unnamed = [{ score: 95 }, { score: 5 }, { score: 95 }, { score: 95 }];
		expect(wordsIn(read('está', [{ word: 'está', score: 30, sounds: unnamed }]))[0]?.sounds).toEqual([
			{ at: 1, sure: true, letters: { start: 1, end: 2 } }
		]);
	});

	it('knows only that something was off where Azure names no other sound', () => {
		const sounds = [{ name: 'x', score: 90 }, { name: 'ue 2', score: 10 }];
		const answer = JSON.stringify(answerWith([{ word: '学', score: 30, sounds }])).replaceAll('NBest', 'No');
		const [word] = wordsIn(readAnswer(answer.replace('No', 'NBest'), '学', 'zh'));
		expect(word).toMatchObject({ verdict: 'off', sounds: [{ at: 1, sure: true }] });
		expect(word?.sounds[0]).not.toHaveProperty('expected');
	});

	it('takes no time for the longest text', () => {
		const text = 'na '.repeat(166).trim();
		const said = text.split(' ').map((word) => ({ word }));
		const before = process.cpuUsage();
		expect(wordsIn(read(text, said))).toHaveLength(166);
		expect(process.cpuUsage(before).user / 1000).toBeLessThan(500);
	});
});
