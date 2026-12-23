// How long something to listen to is, and what is asked about it.
import { LISTENING_KINDS, type AnswerMode } from '../../exercises/types.ts';
import { LEVELS, type Level } from '../../levels.ts';
import type { ClipKind } from '../../listening.ts';

export type Kind = Exclude<ClipKind, 'none'> | 'reply';
export type Plan = {
	/** Of the script. */
	words: number;
	lines: number;
	/** How many of each kind, in the order in which they are asked. */
	exercises: Partial<Record<Kind, number>>;
	/** Whether another kind can take the place of one that does not suit the recording. */
	isMix: boolean;
};

const WORDS: Record<Level, number> = { A1: 70, A2: 110, B1: 160, B2: 230, C1: 290, C2: 290 };
/** Claude counts lines better than words. */
const PER_LINE: Record<Level, number> = { A1: 7, A2: 12, B1: 14, B2: 13, C1: 14, C2: 14 };
/** A short recording has only so much to ask about. */
const MOST: Record<Level, number> = { A1: 7, A2: 8, B1: 10, B2: 12, C1: 12, C2: 12 };

/** What it was about first, the letters last, as the later ones show what was said. */
export const ORDER = ['question', 'details', 'missing', 'spot', 'dictation', 'reply'] as const;
/** What a mix is made of, the most useful first. */
const MIX: Kind[] = [
	...(['question', 'question', 'missing', 'dictation', 'reply', 'details', 'spot'] as const),
	...(['question', 'missing', 'question', 'dictation', 'spot'] as const)
];

const startsAt = (kind: Kind) => LISTENING_KINDS.find((one) => one.kind === kind)?.from ?? 'A1';

type Settings = { roundLength: number; unwantedKinds: readonly string[]; answerMode: AnswerMode };

/** `kind` is null for a mix. */
export function planFor(
	level: Level,
	kind: ClipKind | null,
	{ roundLength, unwantedKinds, answerMode }: Settings
): Plan {
	const words = WORDS[level];
	const lines = Math.round(words / PER_LINE[level]);
	if (kind === 'none') return { words, lines, exercises: {}, isMix: false };
	const most = Math.min(roundLength, MOST[level]);
	const suits = (one: Kind) =>
		LEVELS.indexOf(startsAt(one)) <= LEVELS.indexOf(level) &&
		// There is nothing to choose in a form.
		(answerMode === 'type' || one !== 'details');
	const wanted: Kind[] = kind
		? // One about the whole, or nobody would listen to what it is about. A form is long enough alone.
			['question', ...Array<Kind>(Math.min(most, MOST_ALONE[kind] ?? QUESTIONS[level]) - 1).fill(kind)]
		: MIX.filter((one) => one === 'question' || (suits(one) && !unwantedKinds.includes(one))).slice(0, most);
	const count = (one: Kind) => wanted.filter((other) => other === one).length;
	return {
		words,
		lines,
		exercises: Object.fromEntries(ORDER.flatMap((one) => (count(one) ? [[one, count(one)]] : []))),
		isMix: !kind
	};
}

/** Some can be dropped then, and there are still as many as there should be. */
export const SPARE = 2;

/** With the question. Lines that are read closely; more of them would be the whole script. */
const MOST_ALONE: Partial<Record<Kind, number>> = { details: 2, missing: 5, dictation: 4, spot: 5 };
/** With more of them, one gives away the other. */
const QUESTIONS: Record<Level, number> = { A1: 4, A2: 5, B1: 6, B2: 8, C1: 8, C2: 8 };
