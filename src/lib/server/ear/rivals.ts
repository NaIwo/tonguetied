// What a learner may have said instead of a word, written as a word: "cli" for "gli", "note" for "notte".
// Asked only whether "gli" was said, a judge finds "cli" good enough. Asked for both, it hears which.
import type { HeardWord } from '../../pronunciation.ts';
import { rivalsInPairs } from './pairs.ts';

/** Sounds as they are written, and what becomes of them. The most common mix-ups come first. */
const RULES: Record<string, [RegExp, string][]> = {
	it: [
		...([[/gli/, 'cli'], [/gli(?=[aeou])/, 'li'], [/gli$/, 'li'], [/gn/, 'n']] as [RegExp, string][]),
		...([[/([bcdfglmnprstvz])\1/, '$1'], [/(?<=(?:^|[^aeiou])[aeiou])([lmnprst])(?=[aeiouàèéìòù])/, '$1$1']] as [RegExp, string][])
	],
	es: [[/rr/, 'r'], [/(?<=[aeiouáéíóú])r(?=[aeiouáéíóú])/, 'rr'], [/ñ/, 'n'], [/ll/, 'l']],
	de: [[/ü/, 'u'], [/ö/, 'o'], [/ä/, 'a'], [/(?<=[eiäöülnr])ch/, 'sch'], [/^h(?=[aeiouäöü])/, '']],
	fr: [
		...([[/(?<![aeoqg])u(?![iy])/, 'ou'], [/on(?![aeiouyéèn])/, 'an'], [/[ae]n(?![aeiouyéèn])/, 'on']] as [RegExp, string][]),
		...([[/(?:ain|ein|in)(?![aeiouyéèn])/, 'an'], [/eu(?!r)/, 'é']] as [RegExp, string][])
	],
	en: [
		...([[/th/, 't'], [/th/, 's'], [/ee|ea(?!r)/, 'i'], [/^w(?=[aeiou])/, 'v'], [/ng$/, 'nk']] as [RegExp, string][]),
		...([[/^([^aeiou]*)a(?=[^aeiouwyr]+$)/, '$1e'], [/d$/, 't'], [/g$/, 'ck']] as [RegExp, string][])
	]
};

export type Rival = {
	/** The place of the word in what was heard. */
	index: number;
	/** What may have been said instead of it. */
	word: string;
	/** All of the text, with that in it. */
	text: string;
};

const isUpper = (text: string) => text !== text.toLowerCase();

function mixUps(language: string, word: string) {
	const low = word.normalize('NFC').toLowerCase();
	const ruled = (RULES[language] ?? []).map(([sound, other]) => low.replace(sound, other));
	const all = [...rivalsInPairs(language, low), ...ruled].filter((one) => one && one !== low);
	const isTitle = isUpper(word.slice(0, 1));
	return [...new Set(all)].map((one) => (isTitle ? one.slice(0, 1).toUpperCase() + one.slice(1) : one));
}

/** Each of them costs as much as the recording itself. */
const MOST = 2;
/** In a long text a word is so short that asking again says little. */
const WORDS_MAX = 6;

/** What is worth asking about: first the words that were in doubt, one mix-up for each at a time. */
export function rivalsOf(language: string, text: string, words: HeardWord[]): Rival[] {
	if (words.length > WORDS_MAX) return [];
	const all = words.flatMap((heard, index) => {
		// What is known to be off needs no second opinion, and what was left out has no sound.
		if (heard.isMissing || !heard.to || heard.verdict === 'off') return [];
		return mixUps(language, heard.word).map((word, turn) => ({
			rival: { index, word, text: text.slice(0, heard.start) + word + text.slice(heard.end) },
			rank: turn * 2 + (heard.verdict === 'unsure' ? 0 : 1)
		}));
	});
	return all.toSorted((a, b) => a.rank - b.rank).slice(0, MOST).map(({ rival }) => rival);
}
