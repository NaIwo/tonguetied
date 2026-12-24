// Texts to read as the pages see them: words that can be pointed at, and what each of them means.
import type { Drawing } from './drawings.ts';
import type { Level } from './levels.ts';
import type { Voice } from './listening.ts';
import { sentencesOf } from './sentences.ts';
import { castOf, saidIn, turnsOf, type Turn } from './speakers.ts';
import { sentencesIn, speakable } from './speech.ts';

/** What somebody can ask about a passage. */
export const NOTE_KINDS = ['explain', 'examples', 'rephrase', 'question'] as const;
export type NoteKind = (typeof NOTE_KINDS)[number];
export const NOTE_NAMES: Record<Exclude<NoteKind, 'question'>, string> = {
	explain: 'Explain',
	examples: 'Examples',
	rephrase: 'Other ways'
};

/** How long a text written by Claude is, in minutes. */
export const LENGTHS = { short: 2, medium: 4, long: 8 } as const;
export type Length = keyof typeof LENGTHS;
export const isLength = (value: string): value is Length => Object.hasOwn(LENGTHS, value);

/** How many words somebody reads in a minute, with the time it takes to look at some of them twice. */
const PACE: Record<Level, number> = { A1: 60, A2: 80, B1: 110, B2: 140, C1: 170, C2: 200 };
/** In the first topic, when there is hardly anything one could say. */
const FIRST_WORDS: Record<Length, number> = { short: 40, medium: 60, long: 80 };
/** `grown`: how far somebody has come to what the level allows, from 0 to 1, see `Known`. */
export function wordsFor(length: Length, level: Level, grown = 1) {
	const [first, full] = [FIRST_WORDS[length], LENGTHS[length] * PACE[level]];
	return Math.round((first + (full - first) * grown) / 10) * 10;
}
export const minutesFor = (words: number, level: Level) => Math.max(1, Math.round(words / PACE[level]));
/** How long they read a text of this length, which in the first topics is over in a minute. */
export const minutesOf = (length: Length, level: Level, grown = 1) => minutesFor(wordsFor(length, level, grown), level);
const LENGTH_NAMES: Record<Length, string> = { short: 'Short', medium: 'Medium', long: 'Long' };
/** What a length is called: "4 min", or "Medium" in the first topics, where every text is read in a minute. */
export function nameOfLength(length: Length, level: Level, grown = 1) {
	const all = Object.keys(LENGTHS) as Length[];
	const isTold = new Set(all.map((one) => minutesOf(one, level, grown))).size === all.length;
	return isTold ? `${minutesOf(length, level, grown)} min` : LENGTH_NAMES[length];
}

/** What a text written by Claude is. */
export const KIND_NAMES = {
	story: 'Story',
	article: 'Article',
	letter: 'Letter',
	dialogue: 'Dialogue'
} as const;
export type Kind = keyof typeof KIND_NAMES;
export const isKind = (value: string): value is Kind => Object.hasOwn(KIND_NAMES, value);

/** The shelves that covers stand on. A dialogue is only written when somebody asks for one. */
export const SECTIONS = [
	{ kind: 'story', title: 'Stories', other: 'Other stories' },
	{ kind: 'article', title: 'Good to know', other: 'Other articles' },
	{ kind: 'letter', title: 'Letters and messages', other: 'Other letters' }
] as const satisfies { kind: Kind; title: string; other: string }[];
export type Section = (typeof SECTIONS)[number]['kind'];
export const isSection = (value: string): value is Section => SECTIONS.some(({ kind }) => kind === value);

/** Something that could be written: what stands on the cover. */
export type Idea = {
	title: string;
	drawing: Drawing;
	/** Written by us, and so in the language of the interface. */
	isOurs?: true;
};

/** How hard it is for somebody of their level, and what that means. */
export const EASES = [
	['easier', 'Easy', 'few new words'],
	['usual', 'Just right', 'some new words'],
	['harder', 'Hard', 'many new words']
] as const;
export type Ease = (typeof EASES)[number][0];
export const isEase = (value: string): value is Ease => EASES.some(([ease]) => ease === value);

export const ABOUT_MAX = 300;
export const TITLE_MAX = 120;
/** A passage that is asked about. */
export const QUOTE_MAX = 1000;
export const QUESTION_MAX = 500;
/** A text with more pages cannot be made easier in one go. */
export const EASIER_MAX = 8;
/** A long novel. */
export const BODY_MAX = 1_500_000;
export const PHOTOS_MAX = 10;
/** How many pages of a PDF Claude copies; the text of a longer one is taken from the file. */
export const PDF_PAGES_MAX = 15;

/** A word or an expression of a page and what it means there. */
export type Gloss = {
	/** Where it is on the page. */
	start: number;
	/** As it stands in the text: "se dio cuenta". */
	text: string;
	/** As in a dictionary: "darse cuenta". */
	base: string;
	/** What the base form means, in the native language. */
	meaning: string;
	/** What form it is here, or empty. */
	note: string;
	/** Somebody has marked just these words, which says nothing about each of them. */
	asMarked?: boolean;
};

/** How somebody says what comes next, see `isTone`. Kept beside the page and never shown. */
export type Cue = { start: number; tone: string };

/** A piece of a paragraph; everything that is not a word is there too. */
export type Token = {
	start: number;
	text: string;
	isWord: boolean;
	/** Somebody in the text says it. */
	isSaid: boolean;
};
export type Paragraph = {
	start: number;
	text: string;
	isHeading: boolean;
	/** In a conversation: whose turn it is. */
	turn: Turn | null;
	tokens: Token[];
};

/** A big first letter only fits a letter, in front of enough lines to stand in. */
const OPENING = /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}]/u;
const OPENING_MIN = 80;
export function opensLikeABook(paragraphs: Paragraph[]) {
	const first = paragraphs.find(({ isHeading, turn }) => !isHeading && !turn);
	return first !== undefined && first.text.length >= OPENING_MIN && OPENING.test(first.text);
}

const HEADING = /^#{1,6}[ \t]+/;

/** A passage as it is shown, as it can go across a heading. */
export const withoutMarks = (text: string) => text.replace(/^#{1,6}[ \t]+/gm, '');

/** The lines of a page. Those that belong to one paragraph are put together again below. */
function* linesOf(body: string) {
	for (const { 0: paragraph, index } of body.matchAll(/[^\n]+(?:\n[^\n]+)*/g)) {
		const mark = HEADING.exec(paragraph)?.[0].length ?? 0;
		const lines = mark ? [paragraph.slice(mark)] : paragraph.split('\n');
		let start = index + mark;
		for (const [place, text] of lines.entries()) {
			yield { start, text, isHeading: mark > 0, isFirst: place === 0 };
			start += text.length + 1;
		}
	}
}

function conversationIn(body: string) {
	const lines = [...linesOf(body)];
	return { lines, turns: turnsOf(lines.map(({ text, isHeading }) => (isHeading ? '' : text))) };
}

/** Everybody who says something, in the order in which they first do. */
export function speakersIn(body: string) {
	const { lines, turns } = conversationIn(body);
	return [...new Set(turns.flatMap((turn, index) => (turn ? [lines[index]?.text.slice(0, turn.name) ?? ''] : [])))];
}

/** Takes a page apart. Places count from the beginning of the page. */
export function paragraphsOf(body: string, language: string): Paragraph[] {
	const segmenter = new Intl.Segmenter(language, { granularity: 'word' });
	const tokensOf = (start: number, end: number, isSaid: boolean) => {
		const tokens: Token[] = [];
		for (const { segment, index, isWordLike } of segmenter.segment(body.slice(start, end))) {
			const last = tokens.at(-1);
			if (isWordLike) tokens.push({ start: start + index, text: segment, isWord: true, isSaid });
			else if (last && !last.isWord) last.text += segment;
			else tokens.push({ start: start + index, text: segment, isWord: false, isSaid });
		}
		return tokens;
	};
	const { lines, turns } = conversationIn(body);
	const paragraphs: Omit<Paragraph, 'tokens'>[] = [];
	for (const [index, { start, text, isHeading, isFirst }] of lines.entries()) {
		const turn = turns[index] ?? null;
		const last = paragraphs.at(-1);
		if (last && !isFirst && !turn) last.text += `\n${text}`;
		else paragraphs.push({ start, text, isHeading, turn });
	}
	return paragraphs.map((paragraph) => {
		const { start, text, turn } = paragraph;
		// In a conversation everything is said by somebody.
		const said = turn || paragraph.isHeading ? [] : saidIn(text);
		const ends = [...(turn ? [turn.name, turn.speech] : said.flat()), text.length];
		const tokens = ends.flatMap((end, index) => {
			const from = ends[index - 1] ?? 0;
			return tokensOf(start + from, start + end, said.some((one) => one[0] <= from && end <= one[1]));
		});
		return { ...paragraph, tokens };
	});
}

/** The sentence around a place. Who says it is not a part of it. */
export function sentenceAt({ start, text, turn }: Paragraph, place: number, language: string) {
	const from = turn && place >= start + turn.speech ? turn.speech : 0;
	const said = turn && !from ? text.slice(0, turn.speech) : text.slice(from);
	const at = Math.max(0, place - start - from);
	const found = sentencesOf(said, language).findLast(({ index }) => index <= at);
	if (!found) return { start, text };
	const { segment, index } = found;
	const trimmed = segment.trim();
	return { start: start + from + index + segment.indexOf(trimmed), text: trimmed };
}

export type Passage = { start: number; text: string };

/** A sentence of a page as it is read aloud, and who says it. Nobody, for what is only told. */
export type Told = Passage & { speaker: string; voice: Voice; tone?: string; toneAt?: number };

/** What is read aloud of a page, sentence by sentence. A voice says who speaks, so the names are left out. */
export function toldIn(paragraphs: Paragraph[], speakers: string[], language: string, cues: Cue[] = []): Told[] {
	const voiceOf = castOf(speakers, language);
	const told = paragraphs.flatMap(({ start, text, turn }) => {
		const speaker = turn ? text.slice(0, turn.name) : '';
		const from = turn?.speech ?? 0;
		const voice = voiceOf(speaker || null);
		return sentencesIn(text.slice(from), language).map((sentence): Told => ({
			text: sentence.text,
			start: start + from + sentence.start,
			speaker,
			voice
		}));
	});
	for (const cue of cues) act(told, paragraphs, cue);
	return told;
}

/** Longer than that nobody speaks in one breath. */
const SPEECH_LENGTH = 220;

/** Gives a line its tone, together with the rest of what they say there, or that would sound like somebody else. */
function act(told: Told[], paragraphs: Paragraph[], { start, tone }: Cue) {
	const index = toldAt(told, start);
	const line = told[index];
	const paragraph = paragraphs.findLast((one) => one.start <= (line?.start ?? -1));
	const endOf = (one: Passage) => one.start + one.text.length;
	// One for each is enough, and behind the last one there is nothing left to say.
	if (!line || !paragraph || line.tone || endOf(line) <= start) return;
	const isSaidThere = ([from, to]: [number, number]) =>
		paragraph.start + from < endOf(line) && paragraph.start + to > start;
	const said = paragraph.turn ? paragraph.text.length : saidIn(paragraph.text).find(isSaidThere)?.[1];
	const end = Math.min(paragraph.start + (said ?? 0), line.start + SPEECH_LENGTH);
	const rest = told.slice(index + 1).findIndex((one) => one.start >= end || endOf(one) > line.start + SPEECH_LENGTH);
	const last = told.splice(index + 1, rest < 0 ? Infinity : rest).at(-1);
	const text = last ? paragraph.text.slice(line.start - paragraph.start, endOf(last) - paragraph.start) : line.text;
	const toneAt = speakable(line.text.slice(0, Math.max(0, start - line.start))).length;
	told[index] = { ...line, text, tone, ...(toneAt && { toneAt }) };
}

/** Which sentence a place on the page is in, or else the next one, as in front of what somebody says. */
export function toldAt(told: Told[], place: number) {
	const index = told.findIndex(({ start, text }) => start + text.length > place);
	return index < 0 ? told.length - 1 : index;
}

const APOSTROPHE = /['’]/;
const same = (text: string) => text.toLocaleLowerCase();

/** Finds what is known about a passage: at that very place, or about the same word elsewhere. */
export class Glossary {
	#glosses: Gloss[];
	#byText = new Map<string, Gloss>();
	constructor(glosses: Gloss[]) {
		this.#glosses = glosses;
		for (const gloss of glosses)
			if (!this.#byText.has(same(gloss.text))) this.#byText.set(same(gloss.text), gloss);
	}
	find(start: number, text: string) {
		const end = start + text.length;
		const covers = (gloss: Gloss) =>
			gloss.asMarked
				? gloss.start === start && gloss.text === text
				: gloss.start <= start && gloss.start + gloss.text.length >= end;
		// Of a word and an expression it is part of, the expression says more. What was said last was
		// said about this very place.
		const here = this.#glosses
			.filter(covers)
			.reverse()
			.sort((one, other) => other.text.length - one.text.length)[0];
		const known = here ?? this.#byText.get(same(text));
		if (known || !APOSTROPHE.test(text)) return known ?? null;
		// "l'eau" is one word here, but what is explained is "eau".
		return (
			this.#glosses.find((gloss) => gloss.start > start && gloss.start + gloss.text.length === end) ??
			this.#byText.get(same(text.split(APOSTROPHE).at(-1) ?? '')) ??
			null
		);
	}
}

/** The link that somebody has pasted, also without what it begins with. Null if it is something else. */
export function linkIn(pasted: string) {
	const text = pasted.trim();
	const link = /^https?:\/\/\S+$/i.test(text)
		? text
		: /^(?:[\p{L}\d-]+\.)+\p{L}{2,}(?:[/?#]\S*)?$/u.test(text)
			? `https://${text}`
			: null;
	return link === null ? null : URL.parse(link);
}
