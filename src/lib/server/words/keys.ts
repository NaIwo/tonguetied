// Decides when two entries are the same word. "La casa", "casa" and "casa." are; "el capital" and
// "la capital" are not.
import type { WordKind } from '../../words.ts';

/** Articles and other words that dictionaries put in front, by what they say about the word. */
const BEFORE: Record<string, Record<string, string>> = {
	es: { el: 'm', los: 'm', un: 'm', la: 'f', las: 'f', una: 'f' },
	it: { il: 'm', lo: 'm', i: 'm', gli: 'm', un: 'm', uno: 'm', la: 'f', le: 'f', una: 'f' },
	fr: { le: 'm', un: 'm', la: 'f', une: 'f', les: '', des: '' },
	pt: { o: 'm', os: 'm', um: 'm', a: 'f', as: 'f', uma: 'f' },
	de: { der: 'm', die: 'f', das: 'n', ein: '', eine: 'f' },
	nl: { de: 'c', het: 'n', een: '' },
	sv: { en: 'c', ett: 'n', att: '' },
	nb: { en: 'm', ei: 'f', et: 'n', å: '' },
	da: { en: 'c', et: 'n', at: '' },
	en: { the: '', a: '', an: '', to: '' },
	ro: { un: '', o: 'f', a: '' },
	el: { ο: 'm', η: 'f', το: 'n', οι: '', τα: 'n', ένας: 'm', μια: 'f', μία: 'f', ένα: 'n' },
	hu: { a: '', az: '', egy: '' }
};
/** Joined to the word: "l'eau", "الكتاب" keeps its article, because it can be a part of the word. */
/** What else dictionaries put in brackets in front: "(sich) freuen". */
const REFLEXIVE = new Set(['sich', 'se', 'si', 'się', 'zich', 'sig']);
const ELIDED: Record<string, RegExp> = { fr: /^l'/, it: /^(l|un)'/ };

/** Without a kind, or with 'other', nobody knows. */
export type WordKey = {
	key: string;
	article: string;
	kind?: WordKind;
	/** Other ways to find it: each verb of a pair. */
	forms?: string[];
};

/** Polish verbs are learned in pairs: "robić / zrobić", "uczyć się / nauczyć się". */
const PAIR_PL = /^([\p{L} ]+(?:ć|c)(?: się)?)\s*[/,|–-]\s*([\p{L} ]+(?:ć|c)(?: się)?)$/u;

/** The verbs of a pair, or null. */
export function pairOf(term: string, language: string) {
	const [, one = '', other = ''] = (language === 'pl' && PAIR_PL.exec(term.normalize('NFC').trim())) || [];
	if (!one) return null;
	// "uczyć / nauczyć się"
	const isReflexive = / się$/.test(other) && !/ się$/.test(one);
	return [isReflexive ? `${one.trim()} się` : one.trim(), other.trim()];
}

export function wordKey(term: string, language: string): WordKey {
	const articles = BEFORE[language] ?? {};
	const written = term
		.normalize('NFKC')
		.toLowerCase()
		.trim()
		// "(sich) freuen", "(el) agua"
		.replace(/^\(([^)]*)\)(?=\s*\S)/, (all, inside: string) =>
			inside in articles || REFLEXIVE.has(inside) ? inside : all
		)
		// "el/la estudiante", "der/die Angestellte": either will do.
		.replace(/^(\p{L}+)((?:\s*\/\s*\p{L}+)+)\s+(?=\S)/u, (all) =>
			all.split('/').every((one) => one.trim() in articles) ? '' : all
		);
	const text = clean(withoutNotes(written)) || clean(written);
	const pair = pairOf(withoutNotes(written), language);
	if (pair) return { key: text, article: '', forms: pair };
	const elided = ELIDED[language];
	if (elided?.test(text)) return { key: text.replace(elided, ''), article: '' };
	const [first = '', ...rest] = text.split(' ');
	const article = articles[first];
	return article === undefined || !rest.length
		? { key: text, article: '' }
		: { key: rest.join(' '), article };
}

/** "casa (f.)", "食べる【たべる】" */
const withoutNotes = (text: string) => text.replace(/\([^)]*\)|\[[^\]]*\]|【[^】]*】/g, ' ');

const clean = (text: string) =>
	text
		.replace(/[’ʼ`´]/g, "'")
		// Stress marks in Russian and Ukrainian, vowel signs in Arabic and Hebrew: help for learners.
		.replace(/(?<=\p{Script=Cyrillic})\u0301/gu, '')
		.replace(/[\u064b-\u0652\u0670\u0640\u0591-\u05c7]/g, '')
		.replace(/ё/g, 'е')
		.replace(/[^\p{L}\p{M}\p{N}'\- ]+/gu, ' ')
		.replace(/^['\- ]+|['\- ]+$/g, '')
		.replace(/\s+/g, ' ');

/** "das Essen" and "essen", "el poder" and "poder". */
const isNounAndNot = (one: WordKey, other: WordKey) =>
	one.kind === 'noun' && ['verb', 'adjective', 'adverb'].includes(other.kind ?? '');

/** An article that one of them does not have says nothing against their being the same. */
export const isSameWord = (one: WordKey, other: WordKey) =>
	one.key === other.key &&
	(one.article && other.article
		? one.article === other.article
		: !isNounAndNot(one, other) && !isNounAndNot(other, one));

/**
 * How a word that was found in this form is remembered. "cara" may be a form of "caro", but
 * "la cara" is not, so an article is a part of it.
 */
export const formOf = ({ key, article }: WordKey) => (article ? `${article}:${key}` : key);

const plain = (text: string) =>
	text
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.replace(/ł/g, 'l')
		.replace(/ß/g, 'ss')
		.normalize('NFC');

/** Different words that are easy to take for each other: "hombre" and "hombro", "ano" and "año". */
export function looksLike(one: WordKey, other: WordKey) {
	const [a, b] = [plain(one.key), plain(other.key)];
	if (a === b) return true;
	const length = Math.min(a.length, b.length);
	// In Chinese and Japanese one character is a whole syllable or word.
	if (length < 5 || /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(a)) return false;
	return isOneEditApart(a, b);
}

/** Whether the words may come from one root, going by how they begin: "comer" and "comida". */
export function beginsLike(one: WordKey, other: WordKey) {
	const [a, b] = [[...plain(one.key)], [...plain(other.key)]];
	const length = Math.min(a.length, b.length);
	let same = 0;
	while (same < length && a[same] === b[same]) same++;
	return same >= 3 && same / length >= 0.6;
}

function isOneEditApart(a: string, b: string) {
	if (Math.abs(a.length - b.length) > 1) return false;
	let start = 0;
	while (start < a.length && a[start] === b[start]) start++;
	let end = 0;
	const shorter = Math.min(a.length, b.length);
	while (end < shorter - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
	return Math.max(a.length, b.length) - start - end <= 1;
}

/** Whether nobody would misread one for the other, as more than half of the letters are others. */
export function looksDifferent(one: WordKey, other: WordKey) {
	const [a, b] = [[...plain(one.key)], [...plain(other.key)]];
	// These say too little about how a word sounds.
	if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(a.join('') + b.join(''))) return false;
	let row = Array.from({ length: b.length + 1 }, (_, index) => index);
	for (const [i, letter] of a.entries()) {
		const next = [i + 1];
		for (const [j, other] of b.entries())
			next.push(Math.min(next[j]! + 1, row[j + 1]! + 1, row[j]! + Number(letter !== other)));
		row = next;
	}
	return row.at(-1)! * 2 > Math.max(a.length, b.length);
}
