// Compares what somebody has typed with the answers that are right. Never pedantic about what is not
// a mistake (capitals, punctuation, spaces, contractions), and it tells a slip from a wrong form.
import type { Segment } from '../corrections.ts';
import type { Result } from './types.ts';

export type Rules = {
	/** Of the answer. */
	language: string;
	/** Whether a missing accent is a mistake. */
	strictAccents: boolean;
};
export type Match = {
	result: Result;
	/** What they have written, with what differs put right in it. */
	yours: Segment[];
	/** The right answer that is nearest to it. */
	right: string;
};

type Token = { key: string; start: number; end: number };
/** What has been written, and what it is compared with. */
type Text = { text: string; tokens: Token[] };

/** Words in French and Italian end where an apostrophe is: l’eau. */
const ELIDES = new Set(['fr', 'it']);
const APOSTROPHE = /['’‘ʼ`´′]/gu;

const keyOf = (word: string, language: string) => {
	const key = word
		// Before the next step, which makes a space of some of them.
		.replace(APOSTROPHE, "'")
		.normalize('NFKC')
		.toLowerCase()
		.replace(/^'+|'+$/g, '')
		// Hardly any keyboard has them.
		.replace(/œ/g, 'oe')
		.replace(/æ/g, 'ae');
	// Only in English a word can be another one without it: "we're" and "were".
	return language === 'en' ? key : key.replaceAll("'", '');
};

function read(text: string, language: string): Text {
	const word = ELIDES.has(language)
		? /[\p{L}\p{M}\p{N}]+['’‘ʼ`´′]?/gu
		: /[\p{L}\p{M}\p{N}]+(?:['’‘ʼ`´′][\p{L}\p{M}\p{N}]+)*['’‘ʼ`´′]?/gu;
	return {
		text,
		tokens: [...text.matchAll(word)].map(({ 0: found, index }) => ({
			key: keyOf(found, language),
			start: index,
			end: index + found.length
		}))
	};
}

type Contraction = [pattern: RegExp, long: string[]];
const CONTRACTIONS: Record<string, Contraction[]> = {
	en: [
		[/\bcan(?:'t|not)\b/i, ['can not']],
		[/\bwon't\b/i, ['will not']],
		[/\bshan't\b/i, ['shall not']],
		[/\blet's\b/i, ['let us']],
		[/n't\b/i, [' not']],
		[/(?<=\bi)'m\b/i, [' am']],
		[/'re\b/i, [' are']],
		[/'ve\b/i, [' have']],
		[/'ll\b/i, [' will']],
		[/(?<=\w)'d\b/i, [' would', ' had']],
		[/(?<=\w)'s\b/i, [' is', ' has']]
	],
	de: [[/(?<=\p{L})'s(?!\p{L})/iu, [' es']]]
};
const VARIANTS_MAX = 12;

/** The same said with "I am" for "I'm", in every way the short form can be meant. */
function variants(text: string, language: string) {
	const found = [text];
	for (let index = 0; index < found.length && found.length < VARIANTS_MAX; index++) {
		const plain = (found[index] ?? '').replace(APOSTROPHE, "'");
		for (const [pattern, long] of CONTRACTIONS[language] ?? [])
			for (const words of pattern.test(plain) ? long : []) {
				const longer = plain.replace(pattern, words);
				if (!found.includes(longer)) found.push(longer);
			}
	}
	return found;
}

/** They only say who is meant once more, as the verb does already. */
const SPARE: Record<string, RegExp> = {
	es: /^[\s¿¡]*(?:yo|tú|nosotr[oa]s|vosotr[oa]s)\s+(?=\S+\s+\S)/iu,
	it: /^\s*(?:io|tu|noi|voi)\s+(?=\S+\s+\S)/iu
};
const ARTICLES: Record<string, RegExp> = {
	en: /^\s*(?:the|an?|to)\s+(?=\S)/iu,
	es: /^\s*(?:el|la|los|las|una?|unos|unas)\s+(?=\S)/iu,
	de: /^\s*(?:der|die|das|den|dem|ein|eine[nmr]?)\s+(?=\S)/iu,
	fr: /^\s*(?:(?:les?|la|une?|des|du)\s+|l['’]\s*)(?=\S)/iu,
	it: /^\s*(?:(?:il|lo|la|i|gli|le|uno?|una)\s+|(?:l|un)['’]\s*)(?=\S)/iu
};

/** "la mano" as "mano". */
export const withoutArticle = (term: string, language: string) =>
	term.replace(ARTICLES[language] ?? /^\s+/, '').trim();

const withoutAccents = (key: string) => key.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC');
const UMLAUTS: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' };
/** How German is written where these letters are missing. */
const spelledOut = (key: string) => key.replace(/[äöüß]/g, (letter) => UMLAUTS[letter] ?? letter);

const VOWEL = /^[aeiouy]$/;

/**
 * One slip of the finger in a longer word. Not where endings are, as "comimos" is no typo for
 * "comemos", and no other letter in a short word, as "coche" is none for "noche".
 */
export function isTypo(written: string, right: string) {
	const [a, b] = [withoutAccents(written), withoutAccents(right)];
	if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1 || /\d/.test(a + b))
		return false;
	let start = 0;
	while (start < a.length && a[start] === b[start]) start++;
	let after = 0;
	const shorter = Math.min(a.length, b.length);
	while (after < shorter - start && a.at(-1 - after) === b.at(-1 - after)) after++;
	const [wrong, meant] = [a.slice(start, a.length - after), b.slice(start, b.length - after)];
	// Two letters the wrong way round.
	if (wrong.length === 2 && meant.length === 2) return wrong === `${meant[1]}${meant[0]}`;
	if (wrong.length > 1 || meant.length > 1) return false;
	const letter = wrong || meant;
	const isDoubled = wrong.length !== meant.length && (wrong ? a : b)[start - 1] === letter;
	if (isDoubled) return after > 0;
	if (after < 3) return false;
	if (!wrong || !meant) return true;
	const areVowels = VOWEL.test(wrong) && VOWEL.test(meant);
	return start > 0 && shorter > 5 && !(areVowels && after < 5);
}

type Fit = 'same' | 'slip' | 'typo' | 'wrong';
type Step = { yours?: Token; right?: Token; fit: Fit };
const COST: Record<Fit, number> = { same: 0, slip: 0.1, typo: 0.2, wrong: 1 };

function fitOf(yours: string, right: string, rules: Rules, others: Set<string>): Fit {
	if (yours === right) return 'same';
	// Another word that was there to choose from, or the one that had to be changed.
	if (others.has(yours)) return 'wrong';
	if (rules.language === 'en' && yours.replaceAll("'", '') === right.replaceAll("'", ''))
		return 'slip';
	if (rules.language === 'de' && spelledOut(yours) === spelledOut(right)) return 'slip';
	if (withoutAccents(yours) === withoutAccents(right)) return rules.strictAccents ? 'wrong' : 'slip';
	return isTypo(yours, right) ? 'typo' : 'wrong';
}

/** Lays one next to the other, word by word, so that as little as possible differs. */
function align(yours: Token[], right: Token[], rules: Rules, others: Set<string>) {
	const steps: Step[][] = [];
	const costs: number[][] = [];
	for (let i = 0; i <= yours.length; i++) {
		costs.push([]);
		steps.push([]);
		for (let j = 0; j <= right.length; j++) {
			const [mine, theirs] = [yours[i - 1], right[j - 1]];
			const ways: [number, Step][] = [];
			if (mine && theirs) {
				const fit = fitOf(mine.key, theirs.key, rules, others);
				const before = costs[i - 1]?.[j - 1] ?? 0;
				ways.push([before + COST[fit], { yours: mine, right: theirs, fit }]);
			}
			if (mine) ways.push([(costs[i - 1]?.[j] ?? 0) + 1, { yours: mine, fit: 'wrong' }]);
			if (theirs) ways.push([(costs[i]?.[j - 1] ?? 0) + 1, { right: theirs, fit: 'wrong' }]);
			const best = ways.reduce((a, b) => (b[0] < a[0] ? b : a), ways[0] ?? [0, { fit: 'same' }]);
			costs[i]?.push(best[0]);
			steps[i]?.push(best[1]);
		}
	}
	const path: Step[] = [];
	let [i, j] = [yours.length, right.length];
	while (i || j) {
		const step = steps[i]?.[j];
		if (!step) break;
		path.unshift(step);
		if (step.yours) i--;
		if (step.right) j--;
	}
	return { path, cost: costs[yours.length]?.[right.length] ?? 0 };
}

/** The own text cut where it differs. What differs in a row is put right as a whole. */
function segmentsOf(yours: Text, right: Text, path: Step[]): Segment[] {
	const segments: Segment[] = [];
	let from = 0;
	const keep = (until: number) => {
		if (until > from) segments.push({ text: yours.text.slice(from, until) });
		from = until;
	};
	for (let at = 0; at < path.length; at++) {
		if (path[at]?.fit === 'same') continue;
		const start = at;
		while (path[at + 1] && path[at + 1]?.fit !== 'same') at++;
		const run = path.slice(start, at + 1);
		const mine = run.flatMap(({ yours }) => yours ?? []);
		const theirs = run.flatMap(({ right }) => right ?? []);
		const meant = right.text.slice(theirs[0]?.start ?? 0, theirs.at(-1)?.end ?? 0);
		const [first, last] = [mine[0], mine.at(-1)];
		if (first && last) {
			keep(first.start);
			segments.push({ text: yours.text.slice(first.start, last.end), right: meant });
			from = last.end;
			continue;
		}
		const next = path[at + 1]?.yours;
		keep(next?.start ?? path[start - 1]?.yours?.end ?? 0);
		if (!next && from) segments.push({ text: ' ' });
		segments.push({ text: '', right: meant });
		if (next) segments.push({ text: ' ' });
	}
	keep(yours.text.length);
	return segments;
}

const joined = ({ tokens }: Text) => tokens.map(({ key }) => key).join('');
const digits = ({ tokens }: Text) =>
	tokens.flatMap(({ key }) => (/^\d+$/.test(key) ? [key] : []));
const LONG_NUMBER = 6;

/**
 * Only the spaces differ: "peut être". In numbers they count, or 3.50 would be 350, unless it is a
 * telephone number or a thousand.
 */
function isSpacedOut(one: Text, other: Text) {
	if (!one.tokens.length || joined(one) !== joined(other)) return false;
	const [a, b] = [digits(one), digits(other)];
	if (a.join(' ') === b.join(' ')) return true;
	const isThousand = (groups: string[]) =>
		groups.length > 1 && groups.slice(1).every((group) => group.length === 3);
	return a.join('').length >= LONG_NUMBER || isThousand(a) || isThousand(b);
}

export type Asked = {
	/** Forms that are wrong here, however near they are to the right one. */
	others?: string[];
	/** A whole sentence, in which a pronoun can be left out where the language does so. */
	isSentence?: boolean;
	/** A word from a dictionary, with or without its article. */
	isWord?: boolean;
	/** What is asked for may have other words around it. */
	isNote?: boolean;
};

const ANSWER_MAX = 400;
const SLIPS_PER_WORD = 1 / 4;

/** What differs is most of it, so putting it right word by word would be a riddle. */
const isFarOff = (path: Step[]) =>
	path.length > 2 && path.filter(({ fit }) => fit === 'wrong').length > path.length / 2;

/** `accepted` has the best answer first. */
export function compare(given: string, accepted: string[], rules: Rules, asked: Asked = {}): Match {
	const { language } = rules;
	const answer = given.slice(0, ANSWER_MAX).replace(/\s+/gu, ' ').trim();
	const best = accepted[0] ?? '';
	const wrong: Match = { result: 'wrong', yours: answer ? [{ text: answer, right: best }] : [], right: best };
	const others = new Set(
		(asked.others ?? []).flatMap((other) => read(other, language).tokens.map(({ key }) => key))
	);

	/** Every way to put it that says the same. The first is as it was written. */
	const ways = (text: string) => {
		const shorter = [
			asked.isSentence && SPARE[language],
			asked.isWord && ARTICLES[language]
		].flatMap((spare) => (spare && spare.test(text) ? [text.replace(spare, '')] : []));
		return [text, ...shorter].flatMap((one) => variants(one, language)).map((one) => read(one, language));
	};
	const mine = ways(answer);
	if (!mine[0]?.tokens.length) return wrong;

	let nearest: { cost: number; yours: Text; right: Text; path: Step[]; meant: string } | null = null;
	for (const meant of accepted)
		for (const right of ways(meant))
			for (const yours of mine) {
				if (!right.tokens.length) continue;
				const { path, cost } = align(yours.tokens, right.tokens, rules, others);
				if (!nearest || cost < nearest.cost) nearest = { cost, yours, right, path, meant };
			}
	if (!nearest) return wrong;
	const { path, cost, meant } = nearest;
	if (!cost) return { result: 'right', yours: [{ text: answer }], right: meant };

	if (asked.isNote)
		for (const right of accepted) {
			const words = read(right, language).tokens.map(({ key }) => withoutAccents(key)).join(' ');
			const written = mine[0].tokens.map(({ key }) => withoutAccents(key)).join(' ');
			if (words && ` ${written} `.includes(` ${words} `))
				return { result: 'right', yours: [{ text: answer }], right };
		}

	const isOther = (asked.others ?? []).some((other) => isSame(other, answer, language));
	const spaced = accepted.find((right) => mine[0] && isSpacedOut(mine[0], read(right, language)));
	if (spaced !== undefined && !isOther) {
		const isNumber = /^[\d\s.,:+()/-]+$/.test(answer);
		return isNumber
			? { result: 'right', yours: [{ text: answer }], right: spaced }
			: { result: 'close', yours: [{ text: answer, right: spaced }], right: spaced };
	}

	const typos = path.filter(({ fit }) => fit === 'typo').length;
	const isClose =
		path.every(({ fit }) => fit !== 'wrong') &&
		typos <= Math.max(1, Math.floor(path.length * SLIPS_PER_WORD));
	const isNothingRight = path.every(({ fit }) => fit === 'wrong');
	if (!isClose && (isNothingRight || isFarOff(path))) return wrong;
	return {
		result: isClose ? 'close' : 'wrong',
		yours: segmentsOf(nearest.yours, nearest.right, path),
		right: meant
	};
}

/** The same but for capitals, punctuation and the like. */
export const isSame = (one: string, other: string, language: string) => {
	const keys = (text: string) => read(text, language).tokens.map(({ key }) => key).join(' ');
	return keys(one) === keys(other);
};

export const wordsOf = (text: string, language: string) =>
	read(text, language).tokens.map(({ key }) => key);
