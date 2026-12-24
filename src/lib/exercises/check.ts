// Says whether an answer is right. An answer is always one text, so that a plain form can send it:
// what was picked or typed, and one line for each part when there are several (see `readAnswer`).
//   gap, change, say, guess, dictation: the text   build: the words in order
//   reply, question: the text of the option        fix: the place of the wrong word, what it should be
//   pair, missing, details: a line for each gap    spot: the place of each changed word
//   aloud: the place of each word that was off, see aloud.ts
import type { Segment } from '../corrections.ts';
import { offIn } from './aloud.ts';
import { compare, isSame, wordsOf, type Match, type Rules } from './compare.ts';
import { RESULTS, type AnswerMode, type Exercise, type Option, type Result } from './types.ts';

export type { Rules } from './compare.ts';
export type Part = Match;
export type Checked = {
	result: Result;
	/** Most kinds have one, those with several gaps one for each. */
	parts: Part[];
	/** Why the option that was picked is wrong. Or empty. */
	reason: string;
};

/** A word without the marks around it, such as a comma or "¿". */
export const CORE = /[\p{L}\p{N}](?:.*[\p{L}\p{N}])?/u;

export const ANSWER_MAX = 1000;

const PARTS_MAX = 30;
const clean = (value: FormDataEntryValue) =>
	typeof value === 'string' ? value.replace(/\0/g, '').replace(/\s+/g, ' ').trim() : '';

/**
 * Puts an answer together from a form: every field called `answer`, one on a line. Parts that have to
 * keep their place even when another one is left out are called `answer0`, `answer1` and so on.
 */
export function readAnswer(data: FormData) {
	const parts = data.getAll('answer').map(clean);
	for (let place = 0; place < PARTS_MAX; place++) {
		const part = data.get(`answer${place}`);
		if (part === null) continue;
		while (parts.length <= place) parts.push('');
		parts[place] = clean(part);
	}
	return parts.join('\n').slice(0, ANSWER_MAX).toWellFormed();
}

const isEmpty = (answer: string) => !answer.trim();
const lines = (answer: string) => answer.split('\n').map((line) => line.trim());
const place = (line: string | undefined) => (/^\d{1,3}$/.test(line ?? '') ? Number(line) : -1);
const worst = (parts: Part[]) =>
	RESULTS[Math.max(0, ...parts.map(({ result }) => RESULTS.indexOf(result)))] ?? 'wrong';

function checkPick(options: Option[], answer: string): Checked {
	const right = options.find(({ wrong }) => !wrong)?.text ?? '';
	const picked = options.find(({ text }) => text === answer.trim());
	const isRight = picked?.wrong === '';
	const yours: Segment[] = picked ? [{ text: picked.text }] : [];
	const result = isRight ? 'right' : 'wrong';
	return {
		result,
		parts: [{ result, yours, right: isRight ? picked.text : right }],
		reason: picked?.wrong ?? ''
	};
}

/** Whether the word at this place of what they have written down is the one that was meant. */
const partFor = (given: string | undefined, right: string[], rules: Rules, others: string[]) =>
	compare(given ?? '', right, rules, { others: others.filter((other) => !right.includes(other)) });

/** What is put together from tiles has no typing mistakes. */
function isFromTiles(answer: string, tiles: string[]) {
	const there = new Set(tiles.map((tile) => tile.toLowerCase()));
	return answer.split(/\s+/).every((word) => there.has(word.toLowerCase()));
}

/** A word put together from its letters is right or it is not. */
function spelled(answer: string, right: string): Part {
	const text = answer.replace(/\s+/g, '').normalize('NFC');
	if (text.toLowerCase() === right.normalize('NFC').toLowerCase())
		return { result: 'right', yours: [{ text }], right };
	return { result: 'wrong', yours: text ? [{ text, right }] : [], right };
}

function partsOf(exercise: Exercise, answer: string, rules: Rules): Part[] {
	const { language } = rules;
	const isRight = (text: string) =>
		'accepted' in exercise && exercise.accepted.some((one) => isSame(one, text, language));
	/** What the exercise says it is about, such as "hablo / habló". */
	const { name } = exercise.target;
	switch (exercise.kind) {
		case 'gap': {
			const { accepted, options, cue } = exercise;
			const others = [...options, cue, name].filter((other) => !isRight(other));
			return [compare(answer, accepted, rules, { others })];
		}
		case 'build':
			if (exercise.isWord) return [spelled(answer, exercise.accepted[0] ?? '')];
			return [compare(answer, exercise.accepted, rules, { isExact: true, canMove: true })];
		case 'fix': {
			const { words, wrong, options, accepted } = exercise;
			const [first, second] = lines(answer);
			const found = words[place(first)];
			const isFound = place(first) === wrong;
			const right = words[wrong] ?? '';
			const others = [right, ...options].filter((other) => !isRight(other));
			return [
				{
					result: isFound ? 'right' : 'wrong',
					yours: found === undefined ? [] : [{ text: found }],
					right
				},
				compare(second ?? '', accepted, rules, { others })
			];
		}
		case 'change':
		case 'say': {
			// A word that stayed as it was has not been changed, even if only an accent is missing.
			const meant = new Set(exercise.accepted.flatMap((one) => wordsOf(one, language)));
			const given = exercise.kind === 'change' ? `${exercise.source} ${name}` : name;
			const others = wordsOf(given, language).filter((word) => !meant.has(word));
			const isExact = isFromTiles(answer, exercise.tiles);
			// With the same words as before, the order is all there is to change.
			const inOrder = (text: string) => wordsOf(text, language).toSorted().join(' ');
			const canMove =
				exercise.kind === 'say' || !exercise.accepted.some((one) => inOrder(one) === inOrder(exercise.source));
			return [compare(answer, exercise.accepted, rules, { others, isSentence: true, isExact, canMove })];
		}
		case 'guess': {
			const others = exercise.options.filter((option) => !isRight(option));
			return [compare(answer, exercise.accepted, rules, { others, isWord: true })];
		}
		case 'pair': {
			const given = lines(answer);
			return exercise.sentences.map(({ word }, index) =>
				partFor(given[index], [exercise.words[word]], rules, exercise.words)
			);
		}
		case 'dictation': {
			const isExact = isFromTiles(answer, exercise.tiles ?? []);
			return [compare(answer, exercise.accepted, rules, { isExact })];
		}
		case 'missing': {
			const given = lines(answer);
			return exercise.gaps.map((gap, index) => {
				const right = CORE.exec(exercise.words[gap] ?? '')?.[0] ?? '';
				return partFor(given[index], [right, ...(exercise.also?.[index] ?? [])], rules, exercise.options);
			});
		}
		case 'spot': {
			const { words, changed, said } = exercise;
			const tapped = new Set(lines(answer).map(place).filter((one) => one in words));
			const found = changed.map((at, index): Part => {
				const right = said[index] ?? '';
				return {
					result: tapped.has(at) ? 'right' : 'wrong',
					yours: [{ text: words[at] ?? '', right }],
					right
				};
			});
			const mistaken = [...tapped].filter((at) => !changed.includes(at));
			return [
				...found,
				...mistaken.map((at): Part => {
					const text = words[at] ?? '';
					return { result: 'wrong', yours: [{ text }], right: text };
				})
			];
		}
		case 'details': {
			const given = lines(answer);
			return exercise.fields.map(({ accepted }, index) =>
				compare(given[index] ?? '', accepted, rules, { isNote: true })
			);
		}
		case 'aloud': {
			const { text } = exercise;
			const result = offIn(text, answer)?.length === 0 ? 'right' : 'wrong';
			return [{ result, yours: [{ text }], right: text }];
		}
		case 'reply':
		case 'question':
			return checkPick(exercise.options, answer).parts;
	}
}

export function check(exercise: Exercise, answer: string, rules: Rules): Checked {
	if (exercise.kind === 'reply' || exercise.kind === 'question')
		return checkPick(exercise.options, answer);
	const parts = partsOf(exercise, answer, rules);
	return { result: worst(parts), parts, reason: '' };
}

/**
 * The same exercise with one more right answer, for somebody who had a point. Null when that makes
 * no sense for this kind or this answer.
 */
export function accept<E extends Exercise>(exercise: E, answer: string): E | null {
	if (isEmpty(answer)) return null;
	switch (exercise.kind) {
		case 'reply':
		case 'question': {
			if (!exercise.options.some(({ text }) => text === answer)) return null;
			const options = exercise.options.map((option) =>
				option.text === answer ? { ...option, wrong: '' } : option
			);
			return { ...exercise, options };
		}
		case 'fix': {
			const [first, second] = lines(answer);
			if (place(first) !== exercise.wrong || !second) return null;
			return { ...exercise, accepted: [...exercise.accepted, second] };
		}
		case 'build':
			// There is no other way to spell it.
			if (exercise.isWord) return null;
		// falls through
		case 'gap':
		case 'change':
		case 'say':
		case 'guess':
		case 'dictation':
			return { ...exercise, accepted: [...exercise.accepted, answer.trim()] };
		case 'aloud':
			// "I said it right": there is nothing to widen.
			return offIn(exercise.text, answer) ? exercise : null;
		case 'missing': {
			const given = lines(answer).slice(0, exercise.gaps.length);
			if (given.length < exercise.gaps.length || given.some(isEmpty)) return null;
			const also = given.map((word, index) => [...(exercise.also?.[index] ?? []), word]);
			return { ...exercise, also };
		}
		case 'details': {
			const given = lines(answer);
			if (exercise.fields.some((_, index) => isEmpty(given[index] ?? ''))) return null;
			const fields = exercise.fields.map((field, index) => ({
				...field,
				accepted: [...field.accepted, given[index] ?? '']
			}));
			return { ...exercise, fields };
		}
		default:
			return null;
	}
}

const MISTAKE_MAX = 300;

/** What there is to remember about the learner from a wrong answer: their sentence, and the right one. */
export function mistakeIn(exercise: Exercise, answer: string, { parts }: Checked) {
	const given = answer.trim();
	const [part] = parts;
	if (!given || !part) return null;
	const pairOf = (): [string, string] | null => {
		switch (exercise.kind) {
			case 'gap': {
				const { before, after } = exercise;
				return [`${before}${given}${after}`, `${before}${part.right}${after}`];
			}
			case 'fix': {
				const [, correction = ''] = lines(answer);
				if (part.result === 'wrong' || !correction) return null;
				const sentence = (word: string) => exercise.words.with(exercise.wrong, word).join(' ');
				return [sentence(correction), sentence(parts[1]?.right ?? '')];
			}
			case 'pair': {
				const at = parts.findIndex(({ result }) => result === 'wrong');
				const [sentence, word] = [exercise.sentences[at]?.text, lines(answer)[at]];
				if (!sentence || !word) return null;
				const filled = (text: string) => sentence.replace('___', () => text);
				return [filled(word), filled(parts[at]?.right ?? '')];
			}
			case 'build':
			case 'change':
			case 'say':
				// Something else altogether says little about what they get wrong.
				return part.yours.length > 1 ? [given, part.right] : null;
			default:
				return null;
		}
	};
	const pair = pairOf();
	if (!pair) return null;
	const [wrong, right] = pair.map((text) => text.trim().slice(0, MISTAKE_MAX).toWellFormed());
	return wrong && right ? { wrong, right } : null;
}

/** Kinds in which the learner writes something themselves, unless they would rather pick. */
const TYPED = new Set<Exercise['kind']>(['gap', 'fix', 'change', 'say', 'guess']);
export const isTyped = ({ kind }: Pick<Exercise, 'kind'>, mode: AnswerMode) =>
	mode === 'type' && TYPED.has(kind);
