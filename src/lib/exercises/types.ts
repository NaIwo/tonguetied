// What an exercise is made of. Claude writes them, check.ts says whether an answer is right.
import type { IconName } from '../icons.ts';

export const ANSWER_MODES = ['choose', 'type'] as const;
export type AnswerMode = (typeof ANSWER_MODES)[number];
export const MODE_NAMES = [
	['choose', 'Tap the words'],
	['type', 'Type them']
] as const satisfies [AnswerMode, string][];

/** How long a round can be. */
export const ROUND_LENGTHS = [5, 8, 12] as const;
/** Without hurry, and with a look at what was wrong. */
const MINUTES_EACH = 0.65;
export const minutesFor = (exercises: number) => Math.max(1, Math.round(exercises * MINUTES_EACH));
/** For what somebody asks to practise. */
export const ABOUT_MAX = 200;

/** Some lines of a recording: the places of the first and of the last one. */
export type Part = [from: number, to: number];

/** close: right but for a typo or an accent, which counts as right and is shown. */
export const RESULTS = ['right', 'close', 'wrong'] as const;
export type Result = (typeof RESULTS)[number];

/** What an exercise trains, so that the answer can say something about the learner. */
export type Target = {
	/** The word or the rule, such as "por / para". */
	name: string;
	/** The place of a can-do in the unit of the round. */
	can?: number;
	/** The unit that has the can-do, when it is not the one of the round. */
	unit?: string;
	/** Mistakes of the learner that it comes back to. */
	mistakes?: string[];
	/** A word in it that is worth a flashcard, as in a dictionary. */
	word?: string;
};

type Base = {
	target: Target;
	/** One line in the language of explanations: why the answer is what it is. */
	why: string;
	/** The rule behind it, or nothing if there is none, and one more example, or nothing. For whoever got it wrong. */
	more?: { rule: string; said: string; meaning: string };
	/** Made from a flashcard. Another word there is wrong, but no mistake in the language. */
	fromCard?: true;
	/** From an earlier round, so they have seen the answer. */
	seen?: true;
	/** It went wrong a moment ago and comes back. */
	again?: true;
	/** What Claude said about an answer the learner thought was right too. */
	verdict?: string;
	/** Which part of a guided lesson it asks about, see learn.ts. */
	stage?: number;
};

/** An option to pick, and why it is wrong. Empty for the right one. `means`: in their language, for afterwards. */
export type Option = { text: string; wrong: string; means?: string };

/** A sentence with a gap, filled in by picking or by typing. */
export type Gap = Base & {
	kind: 'gap';
	/** Around the gap. */
	before: string;
	after: string;
	/** What it says, in the native language. */
	meaning: string;
	/** The base form in brackets or another hint that makes only one answer right. Or empty. */
	cue: string;
	/** Shown when it is picked; the first of `accepted` is among them. */
	options: string[];
	accepted: string[];
};

/** Words to put in order, or letters. */
export type Build = Base & {
	kind: 'build';
	meaning: string;
	/** The tiles are the letters of one word. */
	isWord?: true;
	/** With those that are not needed. No capital letter or full stop gives the order away. */
	tiles: string[];
	/** Every right order, the most natural one first, as tiles joined with a space. */
	accepted: string[];
};

/** What to say next in a conversation. */
export type Reply = Base & {
	kind: 'reply';
	/** Who talks to whom and where, in the language of explanations. */
	situation: string;
	lines: { speaker: string; text: string; means?: string }[];
	options: Option[];
	/** The place of the line it answers, when that is heard. Then `lines` is empty. */
	line?: number;
};

/** A sentence with one wrong word: tap it, then put it right. */
export type Fix = Base & {
	kind: 'fix';
	/** The words of the sentence; one of them is wrong. */
	words: string[];
	wrong: number;
	meaning: string;
	/** Shown when it is picked; the first of `accepted` is among them. */
	options: string[];
	/** What the word should be. */
	accepted: string[];
};

/** A sentence to say in another way: another person, another time, another tone. */
export type Change = Base & {
	kind: 'change';
	source: string;
	/** In the language of explanations. */
	instruction: string;
	/** For whoever would rather not type: the words of the first of `accepted`, mixed up. */
	tiles: string[];
	accepted: string[];
};

/** Something to say in the language they learn. */
export type Say = Base & {
	kind: 'say';
	/** In the native language. */
	meaning: string;
	situation: string;
	/** A word the answer has to have. Or empty. */
	use: string;
	/** As in `Change`. */
	tiles: string[];
	accepted: string[];
};

/** Clues that open one by one until the word is found. */
export type Guess = Base & {
	kind: 'guess';
	/** From the hardest to the easiest, in the language they learn. */
	clues: string[];
	/** Shown when it is picked; the first of `accepted` is among them. */
	options: string[];
	accepted: string[];
};

/** Two words that are easy to mix up, and a sentence for each. */
export type Pair = Base & {
	kind: 'pair';
	words: [string, string];
	/** `___` stands for the gap; `word` is the place of the word in `words`. */
	sentences: { text: string; word: 0 | 1 }[];
};

/** A question about what was said, or read. */
export type Question = Base & {
	kind: 'question';
	question: string;
	options: Option[];
	/** The place of the line that has the answer. */
	line: number;
	/** What to hear again for it. Not known of old ones, or when Claude has not said. */
	part?: Part;
	/** The question is a phrase, and the options say what it could mean, in the native language. */
	isPhrase?: true;
};

/** A line to write down as it is heard. */
export type Dictation = Base & {
	kind: 'dictation';
	line: number;
	/** The line and other ways to write the same sounds. */
	accepted: string[];
	/** Its words and a few others, for those who would rather not type. */
	tiles?: string[];
};

/** A line with words missing, to be filled in by ear. */
export type Missing = Base & {
	kind: 'missing';
	line: number;
	/** The words of the line, and the places of those that are missing. */
	words: string[];
	gaps: number[];
	/** Shown when they are picked. */
	options: string[];
	/** What else is right in each gap. */
	also?: string[][];
};

/** A line written down with other words than were said: tap them. */
export type Spot = Base & {
	kind: 'spot';
	line: number;
	words: string[];
	changed: number[];
	/** What was said instead, in the same order. */
	said: string[];
};

/** Times, prices, places and names to note down. */
export type Details = Base & {
	kind: 'details';
	fields: { label: string; accepted: string[]; line: number }[];
};

/** Something to say aloud, for those who have somebody to listen. */
export type Aloud = Base & {
	kind: 'aloud';
	text: string;
	/** In the native language. Or empty. */
	meaning: string;
	/** It is two words that differ in one sound. */
	isPair?: true;
};

export type Exercise =
	| Gap
	| Build
	| Reply
	| Fix
	| Change
	| Say
	| Guess
	| Pair
	| Question
	| Dictation
	| Missing
	| Spot
	| Details
	| Aloud;
export type ExerciseKind = Exercise['kind'];

/** The kinds for practice, in the order they are shown, with the level they start at. */
export const PRACTICE_KINDS = [
	{ kind: 'gap', name: 'Fill the gap', about: 'A word is missing', icon: 'gap', from: 'A1' },
	{ kind: 'build', name: 'Build a sentence', about: 'Put the words in order', icon: 'order', from: 'A1' },
	{ kind: 'reply', name: 'Answer somebody', about: 'Pick what you would say', icon: 'people', from: 'A1' },
	{ kind: 'fix', name: 'Find the mistake', about: 'One word is wrong', icon: 'search', from: 'A2' },
	{ kind: 'change', name: 'Change it', about: 'The same in the past, for example', icon: 'change', from: 'A2' },
	{ kind: 'say', name: 'In your words', about: 'How would you say it?', icon: 'lessons', from: 'A2' },
	{ kind: 'guess', name: 'Guess the word', about: 'Three clues', icon: 'question', from: 'A2' },
	{ kind: 'pair', name: 'Which word', about: 'Two that are nearly the same', icon: 'pair', from: 'B1' },
	{ kind: 'aloud', name: 'Say it aloud', about: 'Hear what was off', icon: 'microphone', from: 'A1' }
] as const satisfies { kind: ExerciseKind; name: string; about: string; icon: IconName; from: string }[];

/** The kinds that go with something to listen to. `reply` works there too. */
export const LISTENING_KINDS = [
	{ kind: 'question', name: 'Questions', from: 'A1' },
	{ kind: 'missing', name: 'Missing words', from: 'A1' },
	{ kind: 'dictation', name: 'Dictation', from: 'A1' },
	{ kind: 'details', name: 'Note it down', from: 'A1' },
	{ kind: 'spot', name: 'Spot the difference', from: 'A2' }
] as const;
