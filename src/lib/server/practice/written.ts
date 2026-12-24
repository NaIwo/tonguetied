// Exercises as Claude writes them, one JSON object after the other, made into ones the app can ask.
// Whatever does not add up is left out: a round that is shorter is better than one that is wrong.
import { shuffled } from '../../exercises/ask.ts';
import { isSame, wordsOf } from '../../exercises/compare.ts';
import type { AnswerMode, Exercise, Option, Target } from '../../exercises/types.ts';
import { isTyped } from '../../exercises/check.ts';

/** What the numbers in an answer stand for, counted from 1. */
export type Numbers = {
	cans: { can: number; unit?: string }[];
	/** The ids of a mistake, which may have been made several times. */
	mistakes: string[][];
};

/** Finds the objects in what has been written so far, however they are laid out. */
export function readObjects(written: string): unknown[] {
	const found: unknown[] = [];
	let start = -1;
	let depth = 0;
	let isInText = false;
	for (let at = 0; at < written.length; at++) {
		const sign = written[at];
		if (isInText) {
			if (sign === '\\') at++;
			// A text never has a line break, so the quotes were not in order.
			else if (sign === '"' || sign === '\n') isInText = false;
		} else if (sign === '"') isInText = depth > 0;
		else if (sign === '{') {
			// A line that begins like this begins a new one, whatever was wrong before it.
			if (depth === 0 || (written[at - 1] === '\n' && written.startsWith('{"kind"', at))) {
				start = at;
				depth = 0;
			}
			depth++;
		} else if (sign === '}' && depth > 0 && --depth === 0) {
			try {
				found.push(JSON.parse(written.slice(start, at + 1)));
			} catch {
				// The next one may be fine.
			}
		}
	}
	return found;
}

const TEXT_MAX = 300;
const WORD_MAX = 80;

const text = (value: unknown, max = TEXT_MAX) => {
	if (typeof value !== 'string') return '';
	const clean = value.replace(/[\s\0]+/g, ' ').trim();
	return clean.length > max ? '' : clean.toWellFormed();
};
const texts = (value: unknown, max = TEXT_MAX) =>
	(Array.isArray(value) ? value : [value]).flatMap((one) => text(one, max) || []);
const entries = (value: unknown): unknown[][] =>
	Array.isArray(value) ? value.filter((one) => Array.isArray(one)) : [];

const RULE_MAX = 250;
/** An example alone helps too, but a rule nobody can see at work does not. */
function moreOf({ rule, example }: Written): Pick<Exercise, 'more'> {
	const [said, meaning] = Array.isArray(example) ? texts(example, WORD_MAX * 2) : [];
	if (!said || !meaning) return {};
	return { more: { rule: text(rule, RULE_MAX), said, meaning } };
}

const hasWord = (text: string) => /[\p{L}\p{N}]/u.test(text);
/** What can be compared: there are words in it. */
const answers = (value: unknown, max = TEXT_MAX) => texts(value, max).filter(hasWord);

/** Without those that are the same but for a capital or a full stop. */
const distinct = (items: string[], language: string) =>
	items.filter((item, index) => items.findIndex((one) => isSame(one, item, language)) === index);

const GAP = /_{2,}/g;
/** The text with one gap in it, or null. */
function withGap(value: unknown) {
	const sentence = text(value);
	return sentence.match(GAP)?.length === 1 ? sentence.replace(GAP, '___') : null;
}

/** "¿Quiere un café, por favor?" as tiles. Not "8:30" in two of them, nor a dash as one. */
export const tilesOf = (sentence: string) =>
	sentence.split(' ').flatMap((word) => {
		const tile = word.replace(/^[^\p{L}\p{N}'’]+|[^\p{L}\p{N}'’]+$/gu, '');
		return hasWord(tile) ? [tile] : [];
	});

/** Whether one has the other in it, word by word. */
const includes = (whole: string, part: string, language: string) =>
	` ${wordsOf(whole, language).join(' ')} `.includes(` ${wordsOf(part, language).join(' ')} `);

const isMadeOf = (words: string[], tiles: string[]) => {
	const left = tiles.map((tile) => tile.toLowerCase());
	return words.every((word) => {
		const at = left.indexOf(word.toLowerCase());
		if (at < 0) return false;
		left.splice(at, 1);
		return true;
	});
};

type Written = Record<string, unknown>;
type Base = Pick<Exercise, 'target' | 'why' | 'more'>;

/** Reads one kind. Null if something is missing or does not add up. */
const READERS: Partial<
	Record<Exercise['kind'], (from: Written, base: Base, mode: AnswerMode, language: string) => Exercise | null>
> = {
	gap(from, base, mode, language) {
		const sentence = withGap(from.sentence);
		const accepted = distinct(answers(from.right, WORD_MAX), language);
		const [best] = accepted;
		const same = (one: string) => (other: string) => isSame(one, other, language);
		const wrong = distinct(answers(from.wrong, WORD_MAX), language)
			.filter((option) => !accepted.some(same(option)))
			.slice(0, 3);
		const cue = text(from.cue, WORD_MAX).replace(/^\((.*)\)$/, '$1');
		const isGivenAway = accepted.some((one) => includes(cue, one, language));
		if (!sentence || !best || !wrong.length || isGivenAway) return null;
		const [before = '', after = ''] = sentence.split('___');
		return {
			...{ kind: 'gap', ...base, before, after, cue, accepted },
			meaning: text(from.meaning),
			options: shuffled([best, ...wrong])
		};
	},

	build(from, base, _mode, language) {
		const meaning = text(from.meaning);
		const [best = [], ...others] = answers(from.right).map(tilesOf);
		const extra = answers(from.extra, WORD_MAX).filter((word) => !word.includes(' '));
		const unneeded = distinct(extra, language)
			.filter((word) => !best.some((tile) => isSame(tile, word, language)))
			.slice(0, 2);
		if (!meaning || best.length < 3 || best.length > 12) return null;
		const orders = others.filter((words) => words.length === best.length && isMadeOf(words, best));
		return {
			...{ kind: 'build', ...base, meaning },
			tiles: mixed([...best, ...unneeded], best),
			accepted: distinct([best, ...orders].map((words) => words.join(' ')), language)
		};
	},

	reply(from, base, _mode, language) {
		const situation = text(from.situation);
		const inTheirs = (means: unknown) => (text(means) ? { means: text(means) } : {});
		const lines = entries(from.lines).flatMap(([speaker, said, means]) => {
			const line = { speaker: text(speaker, WORD_MAX), text: text(said), ...inTheirs(means) };
			return line.text ? [line] : [];
		});
		const [good, itsMeaning] = Array.isArray(from.right) ? from.right : [from.right];
		const right = text(good);
		const all = entries(from.wrong).flatMap(([reply, why, means]): Option[] => {
			const option = { text: text(reply), wrong: text(why), ...inTheirs(means) };
			return hasWord(option.text) && option.wrong ? [option] : [];
		});
		const wrong = all.filter(
			({ text }, index) =>
				!isSame(text, right, language) &&
				all.findIndex((other) => isSame(other.text, text, language)) === index
		);
		if (!situation || !lines.length || !hasWord(right) || wrong.length < 2) return null;
		const options = shuffled([{ text: right, wrong: '', ...inTheirs(itsMeaning) }, ...wrong.slice(0, 3)]);
		return { kind: 'reply', ...base, situation, lines, options };
	},

	fix(from, base, mode, language) {
		const words = text(from.sentence).split(' ');
		const wrongWord = text(from.wrong, WORD_MAX);
		const places = words.flatMap((word, index) => (isSame(word, wrongWord, language) ? [index] : []));
		const [wrong] = places;
		const accepted = distinct(answers(from.right, WORD_MAX), language);
		const [best] = accepted;
		const isOther = (word: string) =>
			!isSame(word, wrongWord, language) && !accepted.some((one) => isSame(one, word, language));
		const others = distinct(answers(from.others, WORD_MAX), language).filter(isOther).slice(0, 2);
		if (words.length < 3 || wrong === undefined || places.length > 1 || !best || best.includes(' '))
			return null;
		if (accepted.some((one) => isSame(one, wrongWord, language))) return null;
		const needsOptions = !isTyped({ kind: 'fix' }, mode);
		if (needsOptions && !others.length) return null;
		return {
			...{ kind: 'fix', ...base, words, wrong, accepted, meaning: text(from.meaning) },
			options: needsOptions ? shuffled([best, ...others]) : []
		};
	},

	change(from, base, mode, language) {
		const source = text(from.source);
		const instruction = text(from.instruction);
		const accepted = distinct(answers(from.right), language);
		const [best] = accepted;
		if (!source || !instruction || !best) return null;
		// "Come?" for "Come." is a change that the check cannot see.
		if (accepted.some((one) => isSame(one, source, language))) return null;
		const tiles = tilesOf(best);
		// What it was before is what somebody would leave as it is.
		const [stale] = tilesOf(source)
			.map((word, index) => (index ? word : word.toLowerCase()))
			.filter((word) => !accepted.some((one) => wordsOf(one, language).includes(word.toLowerCase())));
		return {
			...{ kind: 'change', ...base, source, instruction },
			...asTiles(mode, 'change', tiles, stale ? [stale] : []),
			accepted
		};
	},

	say(from, base, mode, language) {
		const [meaning, situation] = [text(from.meaning), text(from.situation)];
		const accepted = distinct(answers(from.right), language);
		const [best] = accepted;
		if (!meaning || !best) return null;
		const given = text(from.use, WORD_MAX);
		const use = hasWord(given) && accepted.every((one) => includes(one, given, language)) ? given : '';
		return {
			...{ kind: 'say', ...base, meaning, situation, use },
			...asTiles(mode, 'say', tilesOf(best), []),
			accepted
		};
	},

	guess(from, base, mode, language) {
		const accepted = distinct(answers(from.right, WORD_MAX), language);
		const [best] = accepted;
		const clues = texts(from.clues).slice(0, 4);
		const wrong = distinct(answers(from.wrong, WORD_MAX), language)
			.filter((option) => !accepted.some((one) => isSame(one, option, language)))
			.slice(0, 3);
		if (!best || clues.length < 2) return null;
		const word = wordsOf(best, language).at(-1) ?? '';
		if (clues.some((clue) => wordsOf(clue, language).includes(word))) return null;
		const needsOptions = !isTyped({ kind: 'guess' }, mode);
		if (needsOptions && wrong.length < 2) return null;
		const options = needsOptions ? shuffled([best, ...wrong]) : [];
		return { kind: 'guess', ...base, clues, options, accepted };
	},

	pair(from, base, _mode, language) {
		const [one = '', other = ''] = answers(from.words, WORD_MAX);
		const sentences = entries(from.sentences).flatMap(([sentence, word]) => {
			const text = withGap(sentence);
			return text && (word === 0 || word === 1) ? [{ text, word } as const] : [];
		});
		if (!one || !other || isSame(one, other, language) || sentences.length !== 2) return null;
		if (sentences[0]?.word === sentences[1]?.word) return null;
		return { kind: 'pair', ...base, words: [one, other], sentences: shuffled(sentences) };
	}
};

const asTiles = (mode: AnswerMode, kind: 'say' | 'change', best: string[], extra: string[]) => ({
	tiles: isTyped({ kind }, mode) ? [] : mixed([...best, ...extra], best)
});

/** Mixed up, but never by chance in the right order. */
export function mixed(tiles: string[], right: string[]) {
	const order = shuffled(tiles);
	const isGivenAway = right.every((tile, index) => order[index] === tile);
	return isGivenAway ? [...order.slice(1), ...order.slice(0, 1)] : order;
}

/** Makes an exercise of what Claude has written. Null if it cannot be used. */
export function readExercise(
	written: unknown,
	mode: AnswerMode,
	language: string,
	numbers: Numbers
): Exercise | null {
	if (typeof written !== 'object' || written === null) return null;
	const from = written as Written;
	const kind = from.kind as Exercise['kind'];
	const why = text(from.why);
	const read = Object.hasOwn(READERS, String(kind)) ? READERS[kind] : undefined;
	if (!read || !why) return null;
	const can = typeof from.can === 'number' ? numbers.cans[from.can - 1] : undefined;
	const mistakes = typeof from.mistake === 'number' ? numbers.mistakes[from.mistake - 1] : undefined;
	const word = text(from.word, WORD_MAX);
	const target: Target = { name: text(from.target), ...can, ...(mistakes && { mistakes }), ...(word && { word }) };
	return read(from, { target, why, ...moreOf(from) }, mode, language);
}

/** The right sentence or word of an exercise, to tell whether two are the same. */
export function answerOf(exercise: Exercise): string {
	switch (exercise.kind) {
		case 'gap':
			return `${exercise.before}${exercise.accepted[0]}${exercise.after}`;
		case 'fix':
			return exercise.words.with(exercise.wrong, exercise.accepted[0] ?? '').join(' ');
		case 'reply':
			return `${exercise.lines.at(-1)?.text} – ${exercise.options.find(({ wrong }) => !wrong)?.text}`;
		case 'pair':
			return exercise.words.join(' / ');
		case 'aloud':
			return exercise.text;
		default:
			return 'accepted' in exercise ? (exercise.accepted[0] ?? '') : '';
	}
}
