// When each word of a line is said, worked out from how loud the sound is: people pause where there is a
// comma or a full stop, and in between a word takes about as long as its syllables. Nothing has to be
// known about the voice, so it does for every sound there is. Half of the words are found to within
// 0.04 seconds and nine in ten to within 0.13, measured on voices that say when their words begin.
import { isShortened } from './sentences.ts';
import { speakable } from './speech.ts';

/** How loud a sound is, in decibels, once every so many seconds. */
export type Loudness = { levels: ArrayLike<number>; step: number };

/** In seconds. */
const STEP = 0.01;
export function loudnessOf(samples: Float32Array, rate: number): Loudness {
	const size = Math.round(rate * STEP);
	const levels = new Float32Array(Math.floor(samples.length / size));
	for (let index = 0; index < levels.length; index++) {
		let power = 0;
		for (let at = index * size; at < (index + 1) * size; at++) power += (samples[at] ?? 0) ** 2;
		levels[index] = 10 * Math.log10(power / size + 1e-10);
	}
	return { levels, step: size / rate };
}

export type Place = { from: number; to: number };

/** Where in a text the words are, as somebody says them: whatever stands between two spaces. */
export const wordsIn = (text: string): Place[] =>
	[...text.matchAll(/\S+/g)]
		.filter(([word]) => /[\p{L}\p{N}]/u.test(word))
		.map(({ 0: word, index }) => ({ from: index, to: index + word.length }));

/** How much quieter than the loudest parts it has to get for a pause. In decibels. */
const DROP = 31;
/** The mouth is closed for a moment inside of words, too, as in "tutto". In seconds. */
const PAUSE_MIN = 0.075;

/** Where somebody speaks, and the pauses in between, in seconds. */
function pausesIn({ levels, step }: Loudness): { speech: Place; pauses: Place[] } {
	const loud = Float32Array.from(levels).sort()[Math.floor(levels.length * 0.95)] ?? 0;
	const isQuiet = (index: number) => (levels[index] ?? 0) < loud - DROP;
	let first = 0;
	let last = levels.length;
	while (first < last && isQuiet(first)) first++;
	while (last > first && isQuiet(last - 1)) last--;
	const pauses: Place[] = [];
	for (let index = first; index < last; index++) {
		if (!isQuiet(index)) continue;
		const from = index;
		while (isQuiet(index)) index++;
		if ((index - from) * step >= PAUSE_MIN) pauses.push({ from: from * step, to: index * step });
	}
	return { speech: { from: first * step, to: last * step }, pauses };
}

const VOWELS = /[aeiouyàáâãäåæèéêëìíîïòóôõöøœùúûüýąęıаеёиоуыэюя]+/gi;
/** How long a word takes next to the others. A number is much longer than it is written. */
function weightOf(word: string) {
	// "tt" is said once.
	const letters = word.normalize('NFC').replace(/(\p{L})\1/giu, '$1');
	const syllables = letters.match(VOWELS) ?? [];
	const vowels = syllables.join('').length;
	const consonants = (letters.match(/\p{L}/gu)?.length ?? 0) - vowels;
	return syllables.length + vowels / 2 + consonants * 0.85 + (letters.match(/\p{N}/gu)?.length ?? 0) * 6;
}
/** People slow down before they pause. */
const SLOWER = 1.8;

/** How likely somebody pauses behind a word: 2 at the end of a sentence, 1 at a comma. */
function stopAfter(text: string, { from, to }: Place, next: Place | undefined, language: string) {
	const word = text.slice(from, to);
	const between = text.slice(to, next?.from);
	if (/[—–]/.test(between) || /[—–]$/.test(word) || /^[—–(«„“]/u.test(text.slice(next?.from ?? to))) return 2;
	if (/[.!?…:;][^\p{L}\p{N}]*$/u.test(word)) return isShortened(`${word} `, language) ? 0 : 2;
	return /[^\p{L}\p{N}'’]$/u.test(word) ? 1 : 0;
}

/** What it costs, by that, to think that there is no pause, and that there is one. */
const NONE = [0, 1.2, 4];
const ODD = [2.2, 0.3, 0];
/** For every second of a pause that would be nowhere, or in the middle of a sentence. */
const IGNORED = 25;
const INSIDE = 6;

/** The best way so far to have a pause (0 is the beginning) right in front of a word. */
type Way = { cost: number; pause: number; word: number; before: Way | null };

/**
 * When each of the words begins, in seconds. Tries all the ways in which the pauses can stand between
 * the words, and takes the one that needs the least changes of speed.
 */
export function timesOf(text: string, language: string, loudness: Loudness): number[] {
	const words = wordsIn(text);
	const { speech, pauses } = pausesIn(loudness);
	const stops = words.map((word, index) => stopAfter(text, word, words[index + 1], language));
	/** Of everything before a word: how long it takes, and what it costs if there is no pause in it. */
	const weights = [0];
	const quiet = [0];
	for (const [index, { from, to }] of words.entries()) {
		weights.push((weights[index] ?? 0) + weightOf(text.slice(from, to)));
		quiet.push((quiet[index] ?? 0) + (NONE[stops[index] ?? 0] ?? 0));
	}
	/** When what is behind a pause begins, and how long somebody has spoken in front of it. */
	const begins = [speech.from, ...pauses.map(({ to }) => to)];
	const spoken = [0];
	for (const [index, { from }] of [...pauses, { from: speech.to }].entries())
		spoken.push((spoken[index] ?? 0) + from - (begins[index] ?? 0));
	const sentences = stops.filter((stop) => stop === 2).length || 1;
	const pace = (spoken.at(-1) ?? 0) / ((weights.at(-1) ?? 0) + SLOWER * sentences);

	const between = (list: number[], from: number, to: number) => (list[to] ?? 0) - (list[from] ?? 0);
	const ways: Way[][] = [[{ cost: 0, pause: 0, word: 0, before: null }]];
	const reach = (pause: number, word: number) => {
		let best: Way = { cost: Infinity, pause, word, before: null };
		let ignored = 0;
		for (let from = pause - 1; from >= 0; from--) {
			for (const before of ways[from] ?? []) {
				if (before.word >= word) continue;
				const weight = between(weights, before.word, word) + SLOWER;
				const change = between(spoken, from, pause) / pace - weight;
				const cost =
					before.cost + ignored + between(quiet, before.word, word - 1) + change ** 2 / (1.5 * weight + 2);
				if (cost < best.cost) best = { cost, pause, word, before };
			}
			const skipped = pauses[from - 1];
			if (skipped) ignored += (skipped.to - skipped.from) * IGNORED;
		}
		return best;
	};
	for (const [index, { from, to }] of pauses.entries())
		ways.push(
			words.slice(1).map((_, at) => {
				const way = reach(index + 1, at + 1);
				const stop = stops[at] ?? 0;
				return { ...way, cost: way.cost + (ODD[stop] ?? 0) + (stop ? 0 : (to - from) * INSIDE) };
			})
		);

	const times: number[] = Array(words.length).fill(speech.from);
	for (let end = reach(pauses.length + 1, words.length); end.before; end = end.before) {
		const { word: first, pause } = end.before;
		const pace = between(spoken, pause, end.pause) / (between(weights, first, end.word) + SLOWER);
		for (let word = first; word < end.word; word++) {
			let at = (begins[pause] ?? 0) + between(weights, first, word) * pace;
			// Pauses that stand nowhere take their time all the same.
			for (const { from, to } of pauses.slice(pause, end.pause - 1)) if (at > from) at += to - from;
			times[word] = at;
		}
	}
	return times;
}

/** What a player knows about the words of a line: when they begin, how loud it is, or where it is now. */
export type Timing = { starts: number[] } | { loudness: Loudness } | { at: number };

/** Finds the word of a text that is said at a time, if anybody can tell. */
export function wordAt(text: string, language: string, timing: Timing): (time: number) => Place | null {
	const words = wordsIn(text);
	if ('at' in timing) {
		const now = words.findLast(({ from }) => from <= timing.at) ?? null;
		return () => now;
	}
	const said = speakable(text);
	const times = 'starts' in timing ? timing.starts : timesOf(said, language, timing.loudness);
	return (time) => {
		const index = times.findLastIndex((start) => start <= time);
		// What cannot be said has been left out.
		return words[words.length === times.length ? index : Math.round((index * words.length) / times.length)] ?? null;
	};
}
