// Compares what somebody has typed with the answers that are right. Never pedantic about what is not
// a mistake (capitals, punctuation, spaces, contractions), and it tells a slip from a wrong form.
import type { Segment } from '../corrections.ts';
import { isSameValue, numberOf, numbersIn, type Value } from './numbers.ts';
import { canStand } from './order.ts';
import {
	alternativesOf,
	areConfused,
	areForms,
	DAY_PARTS,
	FILLERS,
	plain,
	sparePronouns,
	spelledOut,
	tokenFit,
	tokensOf,
	TURNS,
	withoutAccents,
	type Spare,
	type Token
} from './spelling.ts';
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
	/** Its words are in another order, which is right too, though not the usual one. */
	isMoved?: true;
};

/** A word, or what a part of a contraction or a number stands for, between two places of a text. */
type Edge = {
	key: string;
	/** Without accents. */
	bare: string;
	value?: Value;
	from: number;
	to: number;
	/** The tokens it was written with. */
	first: number;
	last: number;
	/** Whether what was meant is shown, though it is good enough. */
	isLoose?: boolean;
	spare?: Spare;
};
/**
 * A text with every way to say the same as another path through it: "it's" goes from one place to
 * the next directly, or over "it is" and "it has". So the ways never have to be multiplied.
 */
type Text = { text: string; tokens: Token[]; places: number; into: Edge[][] };

function read(given: string, language: string, asked: Asked = {}): Text {
	const text = plain(given);
	const tokens = tokensOf(text, language);
	const others = asked.isExact ? [] : alternativesOf(tokens, language);
	const placeOf: number[] = [];
	let places = 0;
	for (const at of [...tokens.keys(), tokens.length]) {
		placeOf.push(places++);
		for (const other of others) if (other.at === at) places += other.keys.length - 1;
	}
	const into: Edge[][] = Array.from({ length: places }, () => []);
	const add = (edge: Omit<Edge, 'bare'>) => into[edge.to]?.push({ ...edge, bare: withoutAccents(edge.key) });

	const spares = asked.isSentence ? sparePronouns(tokens, language) : [];
	for (const [at, { key }] of tokens.entries()) {
		const spare = spares.find((one) => one.at === at);
		add({ key, from: placeOf[at] ?? 0, to: placeOf[at + 1] ?? 0, first: at, last: at, spare });
	}
	const inner = placeOf.map((place) => place + 1);
	for (const { at, span, keys, isLoose } of others) {
		let from = placeOf[at] ?? 0;
		for (const [index, key] of keys.entries()) {
			const isLast = index === keys.length - 1;
			const to = isLast ? (placeOf[at + span] ?? 0) : (inner[at] ?? 0);
			if (!isLast) inner[at] = to + 1;
			add({ key, from, to, first: at, last: at + span - 1, isLoose });
			from = to;
		}
	}
	if (!asked.isExact)
		for (const { at, span, value } of numbersIn(text, tokens, language)) {
			const [from, to] = [placeOf[at] ?? 0, placeOf[at + span] ?? 0];
			// Where the number is all there is to write, its word is what they learn.
			const isLoose = value.isSpelt && span === tokens.length && !asked.isNote;
			add({ key: '', value, from, to, first: at, last: at + span - 1, isLoose });
		}
	return { text, tokens, places, into };
}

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
type Step = { yours?: Edge; right?: Edge; fit: Fit };
const COST: Record<Fit, number> = { same: 0, slip: 0.1, typo: 0.2, wrong: 1 };
/** Less than any mistake, but a pronoun is rather compared than left out. */
const SPARE_COST = 0.01;
/** For a word around a note that has nothing to do with it. */
const EXTRA_COST = 0.3;
const EXTRAS_MAX = 2;

function wordFit(yours: Edge, right: Edge, { language, strictAccents }: Rules, isExact: boolean): Fit {
	if (yours.key === right.key) return 'same';
	if (isExact) return 'wrong';
	if (language === 'en' && yours.key.replaceAll("'", '') === right.key.replaceAll("'", ''))
		return 'slip';
	if (language === 'de' && spelledOut(yours.key) === spelledOut(right.key)) return 'slip';
	if (areConfused(yours.key, right.key, language)) return 'wrong';
	if (yours.bare === right.bare) return strictAccents ? 'wrong' : 'slip';
	const numbers = [yours, right].map(({ key }) => numberOf(key, language));
	if (numbers.every((number) => number !== undefined) && numbers[0] !== numbers[1]) return 'wrong';
	if (areForms(yours.bare, right.bare, language)) return 'wrong';
	return isTypo(yours.key, right.key) ? 'typo' : 'wrong';
}

type Comparison = { rules: Rules; asked: Asked; others: Set<string>; known: Map<string, Fit> };

function fitOf(yours: Edge, right: Edge, mine: Text, theirs: Text, given: Comparison): Fit {
	const { rules, asked, others, known } = given;
	const isLoose = yours.isLoose || right.isLoose;
	if (yours.value && right.value)
		return isSameValue(yours.value, right.value) ? (isLoose ? 'slip' : 'same') : 'wrong';
	if (yours.value || right.value) return 'wrong';
	const [one, other] = [mine.tokens[yours.first], theirs.tokens[right.first]];
	const special = one && other && !asked.isExact && tokenFit(one, other, rules.language);
	if (special) return special;
	const pair = `${yours.key} ${right.key}`;
	let fit = known.get(pair);
	if (!fit) {
		// Another word that was there to choose from, or the one that had to be changed.
		const isOther = yours.key !== right.key && others.has(yours.key);
		fit = isOther ? 'wrong' : wordFit(yours, right, rules, Boolean(asked.isExact));
		known.set(pair, fit);
	}
	return fit === 'same' && isLoose ? 'slip' : fit;
}

/** Lays one next to the other, word by word, so that as little as possible differs. */
function align(mine: Text, theirs: Text, given: Comparison) {
	const { asked, rules } = given;
	const isFiller = ({ key }: { key: string }) => FILLERS[rules.language]?.has(key) ?? false;
	const isPart = ({ key }: { key: string }) => DAY_PARTS.has(key);
	const canLeaveOut = asked.isNote && !theirs.tokens.every(isFiller);
	const canAddPart = !theirs.tokens.some(isPart);
	const costs: number[][] = [];
	const steps: (Step | null)[][] = [];
	/** What it costs to leave a word of theirs out, or one of ours away. */
	const without = (edge: Edge) =>
		edge.spare || (canLeaveOut && !edge.value && isFiller(edge)) ? SPARE_COST : 1;
	const extra = (edge: Edge, isOutside: boolean) => {
		if (edge.spare) return SPARE_COST;
		if (!asked.isNote || !isOutside) return 1;
		if (!edge.value && (isFiller(edge) || (canAddPart && isPart(edge)))) return SPARE_COST;
		// Another number, or a "not", and it is not the same note any more.
		return edge.value || /\d/.test(edge.key) || TURNS.has(edge.key) ? 1 : EXTRA_COST;
	};
	for (let i = 0; i < mine.places; i++) {
		const [costsHere, stepsHere]: [number[], (Step | null)[]] = [[], []];
		costs.push(costsHere);
		steps.push(stepsHere);
		for (let j = 0; j < theirs.places; j++) {
			let best = i || j ? Infinity : 0;
			let step: Step | null = null;
			const isOutside = j === 0 || j === theirs.places - 1;
			for (const yours of mine.into[i] ?? []) {
				for (const right of theirs.into[j] ?? []) {
					const before = costs[yours.from]?.[right.from] ?? Infinity;
					if (before >= best) continue;
					const fit = fitOf(yours, right, mine, theirs, given);
					if (before + COST[fit] < best) [best, step] = [before + COST[fit], { yours, right, fit }];
				}
			}
			for (const yours of mine.into[i] ?? []) {
				const cost = extra(yours, isOutside);
				const total = (costs[yours.from]?.[j] ?? Infinity) + cost;
				if (total < best) [best, step] = [total, { yours, fit: cost < 1 ? 'same' : 'wrong' }];
			}
			for (const right of theirs.into[j] ?? []) {
				const cost = without(right);
				const total = (costsHere[right.from] ?? Infinity) + cost;
				if (total < best) [best, step] = [total, { right, fit: cost < 1 ? 'same' : 'wrong' }];
			}
			costsHere.push(best);
			stepsHere.push(step);
		}
	}
	const path: Step[] = [];
	let [i, j] = [mine.places - 1, theirs.places - 1];
	for (let step = steps[i]?.[j]; step; step = steps[i]?.[j]) {
		path.unshift(step);
		i = step.yours?.from ?? i;
		j = step.right?.from ?? j;
	}
	return { path: checkPronouns(path), cost: costs.at(-1)?.at(-1) ?? Infinity };
}

/** A pronoun can be left out, but not be another one, or one that the verb does not go with. */
function checkPronouns(path: Step[]): Step[] {
	const alone = (side: 'yours' | 'right') =>
		path.flatMap((step) => (step[side]?.spare && !(step.yours && step.right) ? [step[side].spare.who] : []));
	const [mine, theirs] = [alone('yours'), alone('right')];
	return path.map((step) => {
		const spare = (step.yours ?? step.right)?.spare;
		if (!spare || (step.yours && step.right)) return step;
		const others = step.yours ? theirs : mine;
		const isWrong = others.length ? !others.includes(spare.who) : Boolean(step.yours && spare.isWrong);
		return isWrong ? { ...step, fit: 'wrong' } : step;
	});
}

/** Lays the same words next to each other when they are in another order that is right too, or null. */
function inOwnOrder(mine: Text, theirs: Text, given: Comparison): Step[] | null {
	const { language } = given.rules;
	const edgesOf = ({ tokens, into }: Text) =>
		tokens.flatMap((_, at) => into.flat().find((edge) => edge.first === at && edge.last === at && !edge.value) ?? []);
	const left = edgesOf(theirs);
	const steps = edgesOf(mine).map((yours): Step => {
		const fits = left.map((right) => ({ yours, right, fit: fitOf(yours, right, mine, theirs, given) }));
		const best = fits.toSorted((one, other) => COST[one.fit] - COST[other.fit])[0];
		if (!best || best.fit === 'wrong') return { yours, fit: yours.spare && !yours.spare.isWrong ? 'same' : 'wrong' };
		left.splice(left.indexOf(best.right), 1);
		return best;
	});
	// A pronoun that was left out, but not one that was changed for another.
	if (left.some(({ spare }) => !spare) || (left.length && steps.some(({ right }) => !right))) return null;
	const right = edgesOf(theirs).filter((edge) => !left.includes(edge));
	const order = steps.flatMap(({ right }) => right?.key ?? []);
	return canStand(order, right.map(({ key }) => key), theirs.text, language) ? steps : null;
}

/** A contraction is shown as a whole, even if only one of its words differs. */
function widened(path: Step[]) {
	const differs = path.map(({ fit }) => fit !== 'same');
	const isShared = (one: Edge | undefined, other: Edge | undefined) =>
		Boolean(one && other && one.last >= other.first);
	const spread = (at: number, next: number) => {
		const [one, other] = [path[Math.min(at, next)], path[Math.max(at, next)]];
		if (differs[at] && (isShared(one?.yours, other?.yours) || isShared(one?.right, other?.right)))
			differs[next] = true;
	};
	for (let at = 0; at + 1 < path.length; at++) spread(at, at + 1);
	for (let at = path.length - 1; at > 0; at--) spread(at, at - 1);
	return differs;
}

/** The own text cut where it differs. What differs in a row is put right as a whole. */
function segmentsOf(mine: Text, theirs: Text, path: Step[]): Segment[] {
	const differs = widened(path);
	const segments: Segment[] = [];
	let from = 0;
	const keep = (until: number) => {
		if (until > from) segments.push({ text: mine.text.slice(from, until) });
		from = until;
	};
	const startOf = (edge: Edge | undefined) => edge && mine.tokens[edge.first]?.start;
	const endOf = (edge: Edge | undefined) => edge && mine.tokens[edge.last]?.end;
	for (let at = 0; at < path.length; at++) {
		if (!differs[at]) continue;
		const start = at;
		while (differs[at + 1]) at++;
		const run = path.slice(start, at + 1);
		const yours = run.flatMap(({ yours }) => yours ?? []);
		const right = run.flatMap(({ right }) => right ?? []);
		const [open, close] = [theirs.tokens[right[0]?.first ?? -1], theirs.tokens[right.at(-1)?.last ?? -1]];
		const meant = open && close ? theirs.text.slice(open.start, close.end) : '';
		const [first, last] = [startOf(yours[0]), endOf(yours.at(-1))];
		if (first !== undefined && last !== undefined) {
			keep(first);
			segments.push({ text: mine.text.slice(first, last), right: meant });
			from = last;
			continue;
		}
		const next = startOf(path.slice(at + 1).find(({ yours }) => yours)?.yours);
		keep(next ?? endOf(path.slice(0, start).findLast(({ yours }) => yours)?.yours) ?? 0);
		if (next === undefined && from) segments.push({ text: ' ' });
		segments.push({ text: '', right: meant });
		if (next !== undefined) segments.push({ text: ' ' });
	}
	keep(mine.text.length);
	return segments;
}

/** The same where the words stand in another order, so that each is put right by itself. */
function wordByWord(mine: Text, theirs: Text, steps: Step[]): Segment[] {
	const segments: Segment[] = [];
	let from = 0;
	for (const { yours, right, fit } of steps) {
		const [written, meant] = [mine.tokens[yours?.first ?? -1], theirs.tokens[right?.first ?? -1]];
		if (fit === 'same' || !written || !meant) continue;
		if (written.start > from) segments.push({ text: mine.text.slice(from, written.start) });
		// The first word has a capital only because it was the first one.
		const isLower = meant.start === 0 && written.raw === written.raw.toLowerCase();
		segments.push({ text: written.raw, right: isLower ? meant.raw.toLowerCase() : meant.raw });
		from = written.end;
	}
	return from < mine.text.length ? [...segments, { text: mine.text.slice(from) }] : segments;
}

const joined = ({ tokens }: Text) => tokens.map(({ key }) => key).join('');
const digits = ({ tokens }: Text) => tokens.flatMap(({ key }) => (/^\d+$/.test(key) ? [key] : []));
const LONG_NUMBER = 6;

/**
 * Only the spaces differ: "peut être". In numbers they count, or 3.50 would be 350, unless it is a
 * telephone number.
 */
function isSpacedOut(one: Text, other: Text) {
	if (!one.tokens.length || joined(one) !== joined(other)) return false;
	const [a, b] = [digits(one), digits(other)];
	return a.join(' ') === b.join(' ') || a.join('').length >= LONG_NUMBER;
}

export type Asked = {
	/** Forms that are wrong here, however near they are to the right one. */
	others?: string[];
	/** A whole sentence, in which a pronoun can be left out where the language does so. */
	isSentence?: boolean;
	/** A word from a dictionary, with or without its article. */
	isWord?: boolean;
	/** What is asked for may have a few other words around it. */
	isNote?: boolean;
	/** It was put together from what was there, so nothing in it is a typing mistake. */
	isExact?: boolean;
	/** Another order of the words is right as well where the language allows it. */
	canMove?: boolean;
};

const ANSWER_MAX = 400;
const SLIPS_PER_WORD = 1 / 4;

/** What differs is most of it, so putting it right word by word would be a riddle. */
const isFarOff = (path: Step[]) =>
	path.length > 2 && path.filter(({ fit }) => fit === 'wrong').length > path.length / 2;

const isGoodEnough = (path: Step[]) =>
	path.every(({ fit }) => fit !== 'wrong') &&
	path.filter(({ fit }) => fit === 'typo').length <= Math.max(1, Math.floor(path.length * SLIPS_PER_WORD));

/** What is much longer than any answer is something else, and takes long to compare. */
const isTooLong = (mine: Text, accepted: Text[]) =>
	mine.tokens.length > 3 * Math.max(...accepted.map(({ tokens }) => tokens.length)) + 8;

/** `accepted` has the best answer first. */
export function compare(given: string, accepted: string[], rules: Rules, asked: Asked = {}): Match {
	const { language } = rules;
	const answer = plain(given.slice(0, ANSWER_MAX)).replace(/\s+/gu, ' ').trim();
	const best = accepted[0] ?? '';
	const wrong: Match = { result: 'wrong', yours: answer ? [{ text: answer, right: best }] : [], right: best };
	const right = (meant: string): Match => ({ result: 'right', yours: [{ text: answer }], right: meant });
	if (!wordsOf(answer, language).length) return wrong;
	const same = accepted.find((one) => isSame(one, answer, language));

	const textOf = (text: string) =>
		read(asked.isWord ? withoutArticle(text, language) : text, language, asked);
	const mine = textOf(answer);
	/** "May 15" is as good a note as "15 May". */
	const turned = (text: string) => {
		const words = text.split(' ');
		return asked.isNote && words.length === 2 && /\d/.test(text) ? [words.toReversed().join(' ')] : [];
	};
	const all = accepted
		.flatMap((meant) => [meant, ...turned(meant)].map((text) => ({ meant, theirs: textOf(text) })))
		.filter(({ theirs }) => theirs.tokens.length);
	if (!all.length || isTooLong(mine, all.map(({ theirs }) => theirs))) return wrong;

	const others = new Set((asked.others ?? []).flatMap((other) => wordsOf(other, language)));
	const comparison: Comparison = { rules, asked, others, known: new Map() };
	let nearest: { cost: number; theirs: Text; path: Step[]; meant: string } | null = null;
	for (const { meant, theirs } of all) {
		if (same !== undefined && meant !== same) continue;
		const { path, cost } = align(mine, theirs, comparison);
		if (!nearest || cost < nearest.cost) nearest = { cost, theirs, path, meant };
	}
	if (!nearest) return wrong;
	const { path, meant, theirs } = nearest;
	const extras = path.filter(({ yours, right, fit }) => yours && !right && !yours.spare && fit === 'same');
	const saysMore = (key = '') => !FILLERS[language]?.has(key) && !DAY_PARTS.has(key);
	const isBuried = extras.filter(({ yours }) => saysMore(yours?.key)).length > EXTRAS_MAX;
	if (isBuried) return wrong;
	if (path.every(({ fit }) => fit === 'same')) return right(meant);

	const isOther = (asked.others ?? []).some((other) => isSame(other, answer, language));
	const spaced =
		!isOther && !asked.isExact && all.find(({ theirs }) => isSpacedOut(mine, theirs))?.meant;
	if (spaced) {
		const isNumber = /^[\d\s.,:+()/-]+$/.test(answer);
		return isNumber
			? right(spaced)
			: { result: 'close', yours: [{ text: answer, right: spaced }], right: spaced };
	}

	const isClose = isGoodEnough(path);
	if (!isClose && asked.canMove)
		for (const { meant, theirs } of all) {
			const steps = inOwnOrder(mine, theirs, comparison);
			if (!steps || !isGoodEnough(steps)) continue;
			const isRight = steps.every(({ fit }) => fit === 'same');
			const yours = wordByWord(mine, theirs, steps);
			return { result: isRight ? 'right' : 'close', yours, right: meant, isMoved: true };
		}
	const isNothingRight = path.every(({ fit }) => fit === 'wrong');
	if (!isClose && (isNothingRight || isFarOff(path))) return wrong;
	return { result: isClose ? 'close' : 'wrong', yours: segmentsOf(mine, theirs, path), right: meant };
}

/** The same but for capitals, punctuation and the like. */
export const isSame = (one: string, other: string, language: string) =>
	wordsOf(one, language).join(' ') === wordsOf(other, language).join(' ');

export const wordsOf = (text: string, language: string) =>
	tokensOf(plain(text), language).map(({ key }) => key);
