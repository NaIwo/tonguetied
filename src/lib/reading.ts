// Texts to read as the pages see them: words that can be pointed at, and what each of them means.

/** What somebody can ask about a passage. */
export const NOTE_KINDS = ['explain', 'examples', 'rephrase', 'question'] as const;
export type NoteKind = (typeof NOTE_KINDS)[number];
export const NOTE_NAMES: Record<Exclude<NoteKind, 'question'>, string> = {
	explain: 'Explain',
	examples: 'Examples',
	rephrase: 'Other ways'
};

/** How long a text written by Claude is, in words. */
export const LENGTHS = { short: 100, medium: 220, long: 500 } as const;
export type Length = keyof typeof LENGTHS;
export const LENGTH_NAMES: Record<Length, string> = {
	short: 'Short',
	medium: 'Medium',
	long: 'Long'
};
export const isLength = (value: string): value is Length => Object.hasOwn(LENGTHS, value);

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
};

/** A piece of a paragraph; everything that is not a word is there too. */
export type Token = { start: number; text: string; isWord: boolean };
export type Paragraph = { start: number; text: string; isHeading: boolean; tokens: Token[] };

const HEADING = /^#{1,6}[ \t]+/;

/** A passage as it is shown, as it can go across a heading. */
export const withoutMarks = (text: string) => text.replace(/^#{1,6}[ \t]+/gm, '');

/** Takes a page apart. Places count from the beginning of the page. */
export function paragraphsOf(body: string, language: string): Paragraph[] {
	const segmenter = new Intl.Segmenter(language, { granularity: 'word' });
	const paragraphs: Paragraph[] = [];
	for (const match of body.matchAll(/[^\n]+(?:\n[^\n]+)*/g)) {
		const mark = HEADING.exec(match[0])?.[0].length ?? 0;
		const start = match.index + mark;
		const text = match[0].slice(mark);
		const tokens: Token[] = [];
		for (const { segment, index, isWordLike } of segmenter.segment(text)) {
			const last = tokens.at(-1);
			if (isWordLike) tokens.push({ start: start + index, text: segment, isWord: true });
			else if (last && !last.isWord) last.text += segment;
			else tokens.push({ start: start + index, text: segment, isWord: false });
		}
		paragraphs.push({ start, text, isHeading: mark > 0, tokens });
	}
	return paragraphs;
}

/** The sentence around a place. */
export function sentenceAt({ start, text }: Paragraph, place: number, language: string) {
	const sentences = new Intl.Segmenter(language, { granularity: 'sentence' }).segment(text);
	const found = sentences.containing(Math.max(0, Math.min(place - start, text.length - 1)));
	if (!found) return { start, text };
	const { segment, index } = found;
	const trimmed = segment.trim();
	return { start: start + index + segment.indexOf(trimmed), text: trimmed };
}

export type Passage = { start: number; text: string };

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
		const covers = (gloss: Gloss) => gloss.start <= start && gloss.start + gloss.text.length >= end;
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
