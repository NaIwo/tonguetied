// Words as Claude writes them: one JSON object on a line, so that they can be shown one by one.
import { LINKS, WORD_KINDS, type LinkKind } from '../../words.ts';
import type { WordDraft } from '../schema.ts';
import { looksDifferent, wordKey } from './keys.ts';

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
/** What Claude answers when a word cannot be anything else. */
export const isNothing = (other: string) => /^none\.?$/i.test(other);
const oneOf = <T extends string>(options: readonly T[], value: unknown) =>
	options.find((option) => option === value);

/** `number` tells which of the given words it belongs to, when there were any. */
export type WrittenWord = WordDraft & {
	number: number | null;
	/** It means this wherever it stands. */
	isUsual: boolean;
};

function readLine(line: string): WrittenWord | null {
	let data: unknown;
	try {
		data = JSON.parse(line.trim().replace(/,$/, ''));
	} catch {
		return null;
	}
	if (typeof data !== 'object' || data === null) return null;
	const word = data as Record<string, unknown>;
	const term = text(word.term);
	const meaning = text(word.meaning);
	if (!term || !meaning) return null;
	const related = Array.isArray(word.related) ? word.related : [];
	return {
		isUsual: isNothing(text(word.other)),
		number: typeof word.number === 'number' ? word.number : null,
		term,
		meaning,
		kind: oneOf(WORD_KINDS, word.kind) ?? 'other',
		topic: text(word.topic),
		example: text(word.example),
		exampleMeaning: text(word.exampleMeaning),
		note: text(word.note),
		related: related.flatMap((other, index) => {
			const [name, how] = [text(other?.term), oneOf(LINKS, other?.how)];
			const isFirst = related.findIndex((one) => text(one?.term) === name) === index;
			return how && name && isFirst ? [{ term: name, how }] : [];
		})
	};
}

/** Reads what has been written so far; a line that is not finished yet is left out. */
export const readWords = (written: string) =>
	written.split('\n').flatMap((line) => readLine(line) ?? []);

const wordsOf = (text: string) => text.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? [];

/**
 * Takes back what cannot be of the related words: that a verb and a noun are similar, or two things
 * that are called differently in the native language too, as a spoon and a fork are, and that somebody
 * takes a thing for one with quite another name.
 */
export function withoutNeighbours<T extends WordDraft>(words: T[], language: string): T[] {
	const keyOf = (term: string) => wordKey(term, language);
	const byKey = new Map(words.map((word) => [keyOf(word.term).key, word]));
	const canBe = (word: T, term: string, how: LinkKind) => {
		const other = byKey.get(keyOf(term).key);
		const isOther = other && other.kind !== word.kind;
		const isNoun = word.kind === 'noun';
		if (how === 'confusable') return !((isNoun || isOther) && looksDifferent(keyOf(word.term), keyOf(term)));
		if (how !== 'similar' || !other) return true;
		const meaning = new Set(wordsOf(word.meaning));
		return !isOther && (!isNoun || wordsOf(other.meaning).some((one) => meaning.has(one)));
	};
	return words.map((word) => ({
		...word,
		related: word.related.filter(({ term, how }) => canBe(word, term, how))
	}));
}
