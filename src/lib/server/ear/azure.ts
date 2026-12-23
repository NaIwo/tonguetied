// Has Azure judge how somebody has said a text, with a key of their own. Knows nothing about who they
// are or what they may spend, see judge.ts. Nothing is ever tried twice: it may have been paid for.
// https://learn.microsoft.com/azure/ai-services/speech-service/rest-speech-to-text-short
// Its scores stay in here. They look more exact than they are, so all that leaves is a verdict.
import { createHash } from 'node:crypto';
import {
	isAzureRegion,
	type AzureRegion,
	type HeardSound,
	type HeardWord,
	type Judgement
} from '../../pronunciation.ts';
import { lettersOf } from './letters.ts';
import { contrastOf } from './pairs.ts';
import type { Recorded } from './recording.ts';
import { placesIn, type Place } from './words.ts';

export type AzureFailure =
	/** Wrong, taken back, or from another region. */
	| 'key'
	/** The free hours of the month are used up. */
	| 'quota'
	| 'busy'
	| 'down';
/** Only says what is known to hold neither the key nor what somebody has said. */
export class AzureError extends Error {
	failure: AzureFailure;
	/** It broke off after they had got the recording, so they may have done the work. */
	mayBePaid: boolean;
	constructor(failure: AzureFailure, details: string, mayBePaid = false) {
		super(`Azure: ${failure}: ${details}`);
		this.failure = failure;
		this.mayBePaid = mayBePaid;
	}
}
export type Account = { key: string; region: AzureRegion };

/**
 * All that Azure can judge, whether somebody can learn it here yet or not. One accent for each, as it says
 * nothing about others. https://learn.microsoft.com/azure/ai-services/speech-service/language-support?tabs=pronunciation-assessment
 */
const LOCALES: Record<string, string> = {
	...{ en: 'en-US', es: 'es-ES', de: 'de-DE', fr: 'fr-FR', it: 'it-IT', pt: 'pt-BR', nl: 'nl-NL', ca: 'ca-ES' },
	...{ sv: 'sv-SE', nb: 'nb-NO', da: 'da-DK', fi: 'fi-FI', pl: 'pl-PL', ru: 'ru-RU', ar: 'ar-SA', hi: 'hi-IN' },
	...{ ta: 'ta-IN', zh: 'zh-CN', ja: 'ja-JP', ko: 'ko-KR', vi: 'vi-VN', th: 'th-TH', ms: 'ms-MY' }
};
/** Only here Azure says in IPA which sound it is about, and what it heard instead. */
const NAMES_SOUNDS = 'en-US';
export const AZURE_LANGUAGES = Object.keys(LOCALES);

/** Of 100. An invented mistake is worse than one that is missed, so all of them are low. */
const WORD_OFF = 60; // where Azure itself speaks of a mispronunciation
const SOUND_OFF = 25;
const SOUND_DOUBT = 50;
/** Another sound has to have been much more likely before it is named. */
const HEARD_FROM = 80;
/** In decibels over the noise. With less, nothing is sure. */
const NOISY = 10;

/** Only letters and digits, so that nothing in it could change where it goes or be a second header. */
export const isAzureKey = (text: string) => /^[A-Za-z0-9]{32,128}$/.test(text);

/** A mistake in the environment is the only way to send a key somewhere else. Set in tests. */
function addressOf(region: AzureRegion, service: 'stt.speech.microsoft.com' | 'api.cognitive.microsoft.com') {
	if (!isAzureRegion(region)) throw new AzureError('key', 'no such region');
	return process.env.AZURE_SPEECH_URL || `https://${region}.${service}`;
}

const NOT_SENT = new Set(['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'ENETUNREACH', 'EHOSTUNREACH', 'UND_ERR_CONNECT_TIMEOUT']);

function brokenOff(error: unknown) {
	if (error instanceof AzureError) return error;
	const { name = '', cause } = error instanceof Error ? error : ({} as Partial<Error>);
	const code = String(Object(cause).code ?? '');
	return new AzureError('down', `${name} ${code}`.trim(), !NOT_SENT.has(code));
}

async function refused(response: Response) {
	const { status } = response;
	const text = (await response.text().catch(() => '')).slice(0, 2000);
	const isUsedUp = (status === 403 || status === 429) && /quota/i.test(text);
	const failure = isUsedUp ? 'quota' : status === 401 || status === 403 ? 'key' : status === 429 ? 'busy' : 'down';
	return new AzureError(failure, String(status));
}

async function call(url: string, { key }: Account, timeout: number, init: RequestInit) {
	if (!isAzureKey(key)) throw new AzureError('key', 'not a key');
	try {
		const response = await fetch(url, {
			...init,
			method: 'POST',
			headers: { ...init.headers, 'Ocp-Apim-Subscription-Key': key },
			// Wherever that would lead, neither the key nor the recording must go there.
			redirect: 'error',
			signal: AbortSignal.timeout(timeout)
		});
		if (!response.ok) throw await refused(response);
		return await response.text();
	} catch (error) {
		throw brokenOff(error);
	}
}

/** Whether a key is one, for this region. Costs nothing. Throws an AzureError if not. */
export async function tryAccount(account: Account) {
	const address = addressOf(account.region, 'api.cognitive.microsoft.com');
	await call(`${address}/sts/v1.0/issueToken`, account, 8000, { body: '' });
}

/** With a free key only one recording at a time is listened to. */
const WAITING_MAX = 3;
const queues = new Map<string, { last: Promise<unknown>; count: number }>();

async function inTurn<Result>(key: string, work: () => Promise<Result>) {
	const name = createHash('sha256').update(key).digest('hex');
	const queue = queues.get(name) ?? { last: Promise.resolve(), count: 0 };
	if (queue.count > WAITING_MAX) throw new AzureError('busy', 'too many waiting');
	queues.set(name, queue);
	queue.count++;
	const mine = queue.last.then(work);
	queue.last = mine.catch(() => {});
	try {
		return await mine;
	} finally {
		if (!--queue.count) queues.delete(name);
	}
}

type Asked = { language: string; text: string; recording: Recorded };

/** Throws an AzureError. */
export async function assess(account: Account, { language, text, recording }: Asked): Promise<Judgement> {
	const locale = LOCALES[language];
	if (!locale) throw new AzureError('down', 'not in this language');
	const wanted = {
		...{ ReferenceText: text, GradingSystem: 'HundredMark', Granularity: 'Phoneme' },
		...{ Dimension: 'Comprehensive', EnableMiscue: 'True' },
		...(locale === NAMES_SOUNDS && { PhonemeAlphabet: 'IPA', NBestPhonemeCount: 5 })
	};
	const query = new URLSearchParams({ language: locale, format: 'detailed', profanity: 'raw' });
	const address = addressOf(account.region, 'stt.speech.microsoft.com');
	const answer = await inTurn(account.key, () =>
		call(`${address}/speech/recognition/conversation/cognitiveservices/v1?${query}`, account, 20_000, {
			headers: {
				Accept: 'application/json',
				'Content-Type': 'audio/wav; codecs=audio/pcm; samplerate=16000',
				'Pronunciation-Assessment': Buffer.from(JSON.stringify(wanted)).toString('base64')
			},
			body: recording.wav
		})
	);
	return readAnswer(answer, text, language);
}

/** How well each word fitted, and the worst of its sounds. Kept in here, see above. */
const fits = new WeakMap<HeardWord, { all: number; worst: number }>();
/**
 * The other word has to have fitted so much better, of 100. Tried out with 170 recordings, 82 of them with
 * a mistake: it finds 38 instead of 11, and is wrong about 6 of 490 good words instead of 2.
 */
const BETTER = { unsure: 3, fine: 7 };

/**
 * The places of the words about which `weigh` could still find something else, the one with the worst
 * sound first. Nothing can fit better than a word that was nearly perfect, so asking would be in vain.
 */
export const inDoubt = (words: HeardWord[]) =>
	words
		.flatMap((word, index) => {
			const fit = fits.get(word);
			if (!fit || word.isMissing || word.verdict === 'off') return [];
			if (word.verdict === 'fine' && fit.all + BETTER.fine >= 100) return [];
			return { index, worst: fit.worst, isUnsure: word.verdict === 'unsure' };
		})
		.toSorted((a, b) => Number(b.isUnsure) - Number(a.isUnsure) || a.worst - b.worst)
		.map(({ index }) => index);

/** How well a part of the text fitted, if it was judged by itself. */
function fitOf(judgement: Judgement, start: number, end: number) {
	const words = judgement.kind === 'heard' ? judgement.words : [];
	const inside = words.filter((word) => word.start < end && word.end > start);
	const all = inside.map((word) => fits.get(word)?.all);
	if (!inside.length || inside.some((word) => word.start < start || word.end > end)) return;
	return all.every((fit) => fit !== undefined) ? Math.min(...all) : undefined;
}

/**
 * The same recording, held against another text in which one word is what they may have said instead.
 * Tells which of the two it was, if that is clear.
 */
export function weigh(heard: HeardWord[], index: number, rival: string, other: Judgement): HeardWord[] {
	const mine = heard[index];
	const known = mine && fits.get(mine);
	if (!known || mine.verdict === 'off') return heard;
	const fit = known.all;
	const itsFit = fitOf(other, mine.start, mine.start + rival.length);
	if (itsFit === undefined) return heard;
	const change = (verdict: HeardWord['verdict'], more: Partial<HeardWord>) => {
		const word = { ...mine, verdict, ...more };
		fits.set(word, known);
		return heard.with(index, word);
	};
	if (itsFit > fit + BETTER[mine.verdict]) return change('off', { like: rival });
	return mine.verdict === 'unsure' && fit > itsFit + BETTER.fine ? change('fine', { sounds: [] }) : heard;
}

type Fields = Record<string, unknown>;
const fieldsOf = (value: unknown): Fields => (value && typeof value === 'object' ? (value as Fields) : {});
const list = (value: unknown) => (Array.isArray(value) ? value.map(fieldsOf) : []);
/** The two ways of asking for this give the same, but not in the same place. */
const assessed = (one: Fields) => ({ ...one, ...fieldsOf(one.PronunciationAssessment) }) as Fields;
const numberOf = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : null);
/** From the tenths of a microsecond Azure counts in. */
const milliseconds = (value: unknown) => Math.max(0, Math.round((numberOf(value) ?? 0) / 10_000));

const NOTHING_SAID: Record<string, Judgement> = {
	InitialSilenceTimeout: { kind: 'unheard', why: 'quiet' },
	BabbleTimeout: { kind: 'unheard', why: 'other' },
	NoMatch: { kind: 'unheard', why: 'other' }
};

export function readAnswer(answer: string, text: string, language: string): Judgement {
	let all: Fields;
	try {
		all = fieldsOf(JSON.parse(answer));
	} catch {
		throw new AzureError('down', 'not JSON', true);
	}
	const status = String(all.RecognitionStatus);
	if (Object.hasOwn(NOTHING_SAID, status)) return NOTHING_SAID[status] as Judgement;
	const [best] = list(all.NBest);
	const said = list(best?.Words).filter((word) => typeof word.Word === 'string');
	if (status !== 'Success' || !said.length) throw new AzureError('down', 'no words in the answer', true);
	const isNoisy = (numberOf(all.SNR) ?? Infinity) < NOISY;
	const words = placed(placesIn(text, language), said).map((word) => judged(word, isNoisy, language));
	// They have said something else, and that is no matter of pronunciation.
	if (words.filter(({ isMissing }) => isMissing).length * 2 > words.length)
		return { kind: 'unheard', why: 'other' };
	return { kind: 'heard', words };
}

type Placed = Place & { said: Fields[] };

const charactersOf = (text: string) => [...text.normalize('NFC').toLowerCase().matchAll(/[\p{L}\p{N}]/gu)];

/**
 * Finds the words of the text in the answer, which writes them in its own way and may cut them
 * elsewhere ("peut-être"). What is written very differently ("8:30") finds nothing.
 */
function placed(places: Place[], said: Fields[]): Placed[] {
	const words: Placed[] = places.map((place) => ({ ...place, said: [] }));
	const ours = words.flatMap(({ word }, index) => charactersOf(word).map(([letter]) => ({ letter, index })));
	const kept = said.filter((word) => assessed(word).ErrorType !== 'Insertion');
	const theirs = kept.flatMap((word, index) =>
		charactersOf(String(word.Word)).map(([letter]) => ({ letter, index }))
	);
	const found = kept.map(() => new Map<number, number>());
	for (const [mine, other] of common(ours, theirs, (one, two) => one.letter === two.letter)) {
		const counts = found[other.index];
		counts?.set(mine.index, (counts.get(mine.index) ?? 0) + 1);
	}
	found.forEach((counts, index) => {
		const one = kept[index] as Fields;
		const [most] = [...counts].sort(([, a], [, b]) => b - a);
		// A few letters in common say nothing.
		if (most && most[1] * 2 > charactersOf(String(one.Word)).length) words[most[0]]?.said.push(one);
	});
	return words;
}

/** The longest row of pairs that is in both, in order. */
function common<One, Other>(ones: One[], others: Other[], isSame: (one: One, other: Other) => boolean) {
	const lengths = Array.from({ length: ones.length + 1 }, () => new Uint16Array(others.length + 1));
	const at = (row: number, column: number) => lengths[row]?.[column] ?? 0;
	for (let row = ones.length - 1; row >= 0; row--)
		for (let column = others.length - 1; column >= 0; column--)
			lengths[row]![column] = isSame(ones[row] as One, others[column] as Other)
				? at(row + 1, column + 1) + 1
				: Math.max(at(row + 1, column), at(row, column + 1));
	const pairs: [One, Other][] = [];
	for (let row = 0, column = 0; row < ones.length && column < others.length; ) {
		const [one, other] = [ones[row] as One, others[column] as Other];
		if (isSame(one, other)) {
			pairs.push([one, other]);
			row++;
			column++;
		} else if (at(row + 1, column) >= at(row, column + 1)) row++;
		else column++;
	}
	return pairs;
}

/**
 * What is expected and what may be heard instead in another accent of English, so no mistake. Not
 * the other way round: "t" for "d" is one, and so is "ship" said like "sheep".
 */
const ACCENTS: Record<string, string> = {
	...{ ɑ: 'ɒ ɔ', ɔ: 'ɑ ɒ', æ: 'ɑ a', ɚ: 'ə', ɝ: 'ɜ ə', oʊ: 'əʊ', ʌ: 'ə', ɪ: 'ə', ə: 'ɪ ʌ' },
	...{ t: 'ɾ d ʔ', ɹ: 'ə ɚ r', r: 'ɹ ə ɚ', w: 'ʍ', ɡ: 'g', l: 'ɫ' }
};
const isAccent = (expected: string, heard: string) =>
	Boolean(ACCENTS[expected]?.split(' ').includes(heard));

function soundsOf(word: Fields, offset: number): HeardSound[] {
	return list(word.Phonemes).flatMap((sound, index): HeardSound[] => {
		const { AccuracyScore, NBestPhonemes } = assessed(sound);
		const score = numberOf(AccuracyScore);
		if (score === null || score >= SOUND_DOUBT) return [];
		const at = offset + index;
		const expected = String(sound.Phoneme ?? '');
		const all = list(NBestPhonemes);
		// In most languages Azure only knows that something is off, but not what. In Chinese it names what
		// should be there, in its own way, and never what was.
		if (!expected || !all.length) return [{ at, sure: score < SOUND_OFF }];
		const [likely] = all.toSorted((a, b) => (numberOf(b.Score) ?? 0) - (numberOf(a.Score) ?? 0));
		const heard = String(likely?.Phoneme ?? '');
		if (heard && isAccent(expected, heard)) return [];
		const isNamed = heard && heard !== expected && (numberOf(likely?.Score) ?? 0) >= HEARD_FROM;
		// If it sounded like itself more than like anything else, there is nothing to say for sure.
		return [{ at, expected, ...(isNamed && { heard }), sure: score < SOUND_OFF && Boolean(isNamed) }];
	});
}

function judged({ word, start, end, said }: Placed, isNoisy: boolean, language: string): HeardWord {
	const spoken = said.filter((one) => assessed(one).ErrorType !== 'Omission');
	const place = { word, start, end };
	if (!spoken.length) {
		const isMissing = said.length > 0;
		return { ...place, from: 0, to: 0, verdict: isMissing ? 'off' : 'unsure', isMissing, sounds: [] };
	}
	let count = 0;
	const names = spoken.flatMap((one) => list(one.Phonemes).map(({ Phoneme }) => String(Phoneme ?? '')));
	const letters = lettersOf(language, word, names);
	const sounds = spoken.flatMap((one) => {
		const found = soundsOf(one, count);
		count += list(one.Phonemes).length;
		return found.map((sound): HeardSound => {
			const { at, expected, heard } = sound;
			const contrast = expected && heard && contrastOf(language, expected, heard, at === names.length - 1);
			const place = letters[at];
			const more = { ...(contrast && { contrast }), ...(place && { letters: place }) };
			return { ...sound, ...more, sure: sound.sure && !isNoisy };
		});
	});
	const scores = spoken.map((one) => numberOf(assessed(one).AccuracyScore));
	const isLow = scores.some((score) => score !== null && score < WORD_OFF);
	const isUnknown = scores.includes(null);
	// One low sound may be a slip of the microphone, unless the whole word is low or another sound is clear.
	const isOff = sounds.some(({ sure, heard }) => sure && (isLow || heard));
	const verdict = isOff ? 'off' : isLow || isUnknown || sounds.length ? 'unsure' : 'fine';
	if (!isOff) for (const sound of sounds) sound.sure = false;
	const last = spoken.at(-1);
	const heard: HeardWord = {
		...{ ...place, verdict, isMissing: false, sounds },
		from: milliseconds(spoken[0]?.Offset),
		to: milliseconds((numberOf(last?.Offset) ?? 0) + (numberOf(last?.Duration) ?? 0))
	};
	if (!isUnknown) {
		const all = Math.min(...scores.map((score) => score ?? 0));
		const every = spoken.flatMap((one) => list(one.Phonemes).map((sound) => numberOf(assessed(sound).AccuracyScore)));
		fits.set(heard, { all, worst: Math.min(all, ...every.map((score) => score ?? all)) });
	}
	return heard;
}
