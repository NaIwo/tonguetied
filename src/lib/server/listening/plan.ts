// How long something to listen to is, and what is asked about it.
import { LISTENING_KINDS, type AnswerMode } from '../../exercises/types.ts';
import { LEVELS, type Level } from '../../levels.ts';
import { CLIP_LENGTHS, type ClipKind, type ClipLength } from '../../listening.ts';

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

/** What is said in a minute. Whoever begins has it played more slowly. */
const PER_MINUTE: Record<Level, number> = { A1: 90, A2: 110, B1: 130, B2: 130, C1: 145, C2: 145 };
/** Claude counts lines better than words. */
const PER_LINE: Record<Level, number> = { A1: 7, A2: 12, B1: 14, B2: 13, C1: 14, C2: 14 };

/** In minutes, for those who have not said how long. */
const USUAL: Record<Level, ClipLength> = { A1: 1, A2: 1, B1: 1, B2: 2, C1: 2, C2: 2 };
/** `last`: what they asked for the last time. */
export const lengthFor = (level: Level, last: number): ClipLength =>
	CLIP_LENGTHS.find((one) => one === last) ?? USUAL[level];

/** A short recording has only so much to ask about. */
const mostAbout = (words: number) => Math.min(12, Math.floor(5 + words / 30));
/** With more questions of one kind, one gives away the other. */
const mostQuestions = (words: number) => Math.min(8, Math.floor(2 + words / 40));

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
	{ roundLength, unwantedKinds, answerMode }: Settings,
	minutes: ClipLength = USUAL[level]
): Plan {
	const words = PER_MINUTE[level] * minutes;
	const lines = Math.round(words / PER_LINE[level]);
	if (kind === 'none') return { words, lines, exercises: {}, isMix: false };
	const most = Math.min(roundLength, mostAbout(words));
	const suits = (one: Kind) =>
		LEVELS.indexOf(startsAt(one)) <= LEVELS.indexOf(level) &&
		// There is nothing to choose in a form.
		(answerMode === 'type' || one !== 'details');
	const wanted: Kind[] = kind
		? // One about the whole, or nobody would listen to what it is about. A form is long enough alone.
			['question', ...Array<Kind>(Math.min(most, MOST_ALONE[kind] ?? mostQuestions(words)) - 1).fill(kind)]
		: MIX.filter((one) => one === 'question' || (suits(one) && !unwantedKinds.includes(one))).slice(0, most);
	const count = (one: Kind) => wanted.filter((other) => other === one).length;
	return {
		words,
		lines,
		exercises: Object.fromEntries(ORDER.flatMap((one) => (count(one) ? [[one, count(one)]] : []))),
		isMix: !kind
	};
}

/** How many exercises that makes. */
export const countOf = ({ exercises }: Plan) =>
	Object.values(exercises).reduce((sum, number) => sum + number, 0);

/** Some can be dropped then, and there are still as many as there should be. */
export const SPARE = 2;

/** With the question. Lines that are read closely; more of them would be the whole script. */
const MOST_ALONE: Partial<Record<Kind, number>> = { details: 2, missing: 5, dictation: 4, spot: 5 };
