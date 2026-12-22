// What is on a flashcard, for the app and for Anki alike.
import type { Direction } from '../words.ts';

export type CardText = {
	term: string;
	meaning: string;
	example: string;
	exampleMeaning: string;
	note: string;
};

/** Longer text is set smaller. Anki cannot measure it, so the class is decided here. */
export function sizeOf({ term, meaning }: Pick<CardText, 'term' | 'meaning'>) {
	const length = Math.max([...term].length, [...meaning].length);
	// One long word does not fit in a line of large letters either.
	const word = Math.max(...`${term} ${meaning}`.split(/[\s-]+/).map((part) => [...part].length));
	return length > 60 || word > 22 ? 'tt-longer' : length > 22 || word > 12 ? 'tt-long' : '';
}

export const question = (word: CardText, direction: Direction) =>
	direction === 'recognise' ? word.term : word.meaning;

const letters = (text: string) => text.normalize('NFC').toLowerCase();

/** Splits an example into the word being learned, also in another form, and the rest. */
export function highlight(example: string, term: string): { text: string; isWord: boolean }[] {
	const parts = letters(term).match(/[\p{L}\p{M}]+/gu) ?? [];
	// The article and the other small words are not what it is about.
	const [longest = ''] = parts.toSorted((a, b) => b.length - a.length);
	const stem = [...longest].slice(0, Math.max(3, Math.ceil(longest.length * 0.6))).join('');
	const tokens = example.split(/([\p{L}\p{M}]+)/u);
	// Without spaces between words, as in Japanese, the term can only be found as it is.
	const at = letters(example).indexOf(letters(term));
	if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u.test(term) && at >= 0)
		return [
			{ text: example.slice(0, at), isWord: false },
			{ text: example.slice(at, at + term.length), isWord: true },
			{ text: example.slice(at + term.length), isWord: false }
		];
	return tokens
		.filter(Boolean)
		.map((text) => ({ text, isWord: Boolean(stem) && letters(text).startsWith(stem) }));
}
