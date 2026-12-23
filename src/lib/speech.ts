// Text that is read aloud: what can be, how it is cut, and where its sound is.
import type { Voice } from './listening.ts';
import type { Purpose } from './natural.ts';

/** One line to read aloud. The same text always sounds the same, so its sound is kept. */
export type Spoken = {
	text: string;
	/** The code of its language, such as "es". */
	language: string;
	/** A woman if left out. */
	voice?: Voice;
	/** Where its sound is, if it is not to be known what it says. The text is empty then. */
	address?: string;
	/** A voice of ElevenLabs to try out, instead of the one that was chosen. */
	as?: string;
	/** A recording in this browser, such as what they have just said themselves. */
	take?: string;
	/** Read by the voice for this other language, so that one person speaks both. */
	by?: string;
	/** Belongs to the same sentence as the line before it. */
	isJoined?: boolean;
	/** For those who pay for it. Just to read, if left out. */
	purpose?: Purpose;
	/** How it is said, for voices that can act: "surprised". Nobody ever sees or hears the word itself. */
	tone?: string;
	/** Where in the `speakable` text that begins, if not at once. */
	toneAt?: number;
};

const TONE_MAX = 30;
/** A few plain words. It comes from Claude or from an address, and goes to a voice as it is. */
export const isTone = (text: string) => text.length > 1 && text.length <= TONE_MAX && /^[a-z]+(?: [a-z]+){0,2}$/.test(text);

/** The languages the voices in `voice/` can speak well enough. */
export const SPOKEN_LANGUAGES = ['en', 'es', 'de', 'fr', 'it'];
/** Those that ElevenLabs is asked to speak. */
export const NATURAL_LANGUAGES = [...SPOKEN_LANGUAGES, 'pl'];

/** How fast it is played, in percent. The voices themselves always speak at the same speed. */
export const SPEEDS = [60, 80, 100, 120] as const;
export type Speed = (typeof SPEEDS)[number];
export const isSpeed = (value: number): value is Speed => SPEEDS.some((speed) => speed === value);
/** "0.8×" */
export const speedName = (speed: number) => `${speed / 100}×`;

/** The longest line. Longer text has to be cut, see `linesOf`. */
export const SPEECH_MAX = 600;

/** A text as it goes to a voice: without what is only for the eye. Empty if nothing is left to say. */
export function speakable(text: string) {
	const plain = text
		.normalize('NFC')
		.replace(/\p{Cf}+/gu, '')
		.replace(/[\p{Cc}\p{Cs}\p{Extended_Pictographic}*_`#<>|~[\]{}\\]+/gu, ' ')
		// Two forms of a word, such as "el/la".
		.replace(/\s*[/·•]\s*/g, ', ')
		.replace(/\s+/g, ' ')
		.trim();
	return /[\p{L}\p{N}]/u.test(plain) ? plain : '';
}

/** Where the sound of a line is. With other voices, which have another tag, it is somewhere else. */
export function addressOf(line: Spoken, tag = '') {
	const { text, language, voice = 'woman', as, by, address, take, tone, toneAt } = line;
	const known = take ?? address;
	if (known) return known;
	const said = tone && { tone, ...(toneAt && { at: String(toneAt) }) };
	const query = { text, ...(as && { as }), ...(by && { by }), ...said, ...(tag && { v: tag }) };
	return `/voice/${language}/${voice}?${new URLSearchParams(query)}`;
}

/** Long enough to sound like one thought, short enough not to wait long for the first one. */
const LINE_LENGTH = 220;

/** Cuts a longer text into lines between its sentences. */
export function linesOf(text: string, language: string): string[] {
	const lines: string[] = [];
	const add = (part: string) => {
		const last = lines.at(-1);
		if (last !== undefined && last.length + part.length <= LINE_LENGTH) lines[lines.length - 1] += part;
		else lines.push(part);
	};
	for (const paragraph of text.split(/\n+/)) {
		const sentences = new Intl.Segmenter(language, { granularity: 'sentence' }).segment(paragraph);
		for (const { segment } of sentences) {
			if (segment.length <= SPEECH_MAX) add(segment);
			else for (const part of segment.match(/.{1,200}(?:\s|$)|.{1,200}/gsu) ?? []) add(part);
		}
		add(' ');
	}
	return lines.map((line) => line.replace(/\s+/g, ' ').trim()).filter((line) => /[\p{L}\p{N}]/u.test(line));
}

/** A lone "No." is swallowed by the voices, so it is read together with what is next to it. */
const SENTENCE_MIN = 15;

/** The sentences of a text one by one, by where they start. Very long ones are cut. */
export function sentencesIn(text: string, language: string) {
	const found: { start: number; text: string }[] = [];
	const add = (part: string, start: number) => {
		const trimmed = part.trim();
		if (speakable(trimmed)) found.push({ start: start + part.indexOf(trimmed), text: trimmed });
	};
	let start = 0;
	const cut = (end: number) => {
		if (end - start <= SPEECH_MAX) add(text.slice(start, end), start);
		else
			for (const { 0: part, index } of text.slice(start, end).matchAll(/.{1,200}(?:\s|$)|.{1,200}/gsu))
				add(part, start + index);
		start = end;
	};
	for (const { segment, index } of new Intl.Segmenter(language, { granularity: 'sentence' }).segment(text)) {
		const end = index + segment.length;
		const isShort = (from: number, to: number) => text.slice(from, to).trim().length < SENTENCE_MIN;
		if (!isShort(start, end) && !(isShort(end, text.length) && end < text.length)) cut(end);
	}
	if (start < text.length) cut(text.length);
	return found;
}

/** These are heard once, and not again with every part of a sentence. */
const SOUND = /^(?:sighs|laughs|chuckles|giggles|gasps|groans|clears)\b/;

/** Lines that are only for the eye: tables, quotes, lists and headings. */
export const SHOWN = /^\s*(?:[|>#]|[-*+](?:\s|$)|\d+[.)](?:\s|$))/;

/**
 * What a teacher says of a reply: everything in plain sentences, each language with its own accent.
 * What is **bold** in a reply in another language is in the one that is being learned. While the
 * reply is being written, what is there already does not change, except for the last line. The tone
 * is that of the first sentence, which reacts to what somebody has said.
 */
export function aloud(text: string, learning: string, explainedIn = learning, tone = ''): Spoken[] {
	const lines: Spoken[] = [];
	let isFirst = true;
	for (const paragraph of text.split('\n').filter((line) => !SHOWN.test(line))) {
		let isJoined = false;
		isFirst &&= !lines.length;
		const parts = explainedIn === learning ? [paragraph.replaceAll('**', '')] : paragraph.split('**');
		for (const [index, part] of parts.entries()) {
			const language = index % 2 ? learning : explainedIn;
			for (const line of sentencesOf(part, language)) {
				// What follows a word in the other language may begin with a comma.
				const text = speakable(line).replace(/^[\s,;:.)–-]+/, '');
				if (!text) continue;
				lines.push({
					...{ text, language },
					...(language !== learning && { by: learning }),
					...(isJoined && { isJoined }),
					...(tone && isFirst && !(lines.length && SOUND.test(tone)) && { tone })
				});
				isJoined = !/[.!?…:]["”»)]*$/.test(text);
				isFirst &&= isJoined;
			}
		}
	}
	return lines;
}

/** The first one on its own, so that nobody has to wait for the second. */
function sentencesOf(text: string, language: string) {
	const [first] = new Intl.Segmenter(language, { granularity: 'sentence' }).segment(text);
	if (!first) return [];
	return [first.segment, text.slice(first.segment.length)].flatMap((part) => linesOf(part, language));
}
