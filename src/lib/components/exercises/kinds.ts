import type { Snippet } from 'svelte';
import type { Asked } from '#lib/exercises/ask.ts';
import type { Checked } from '#lib/exercises/check.ts';
import type { Exercise, ExerciseKind, Part } from '#lib/exercises/types.ts';

/** Codes of the languages, for screen readers and the letters that are hard to type. */
export type Languages = { learning: string; native: string; explained: string };

/** What the component of a kind gets. Its fields are called `answer`, see `readAnswer`. */
export type KindProps<K extends ExerciseKind> = {
	asked: Extract<Asked, { kind: K }>;
	/** What they answered and what was right. Null while it is still to be answered. */
	done: { answer: string; checked: Checked; exercise: Extract<Exercise, { kind: K }> } | null;
	languages: Languages;
	hear?: Hear | undefined;
};

/** Plays a line of the recording, a part of it, or with null all of it: a button, only its icon, with
    what is said in the line, or only with what it means, when the line is there already. */
export type Hear = Snippet<[lines: number | Part | null, look?: 'button' | 'icon' | 'text' | 'meaning']>;

/** What a list of options shows once one is picked. */
export const picked = (done: { answer: string; checked: Checked } | null) =>
	done && {
		picked: done.answer,
		right: done.checked.result === 'wrong' ? (done.checked.parts[0]?.right ?? '') : done.answer
	};
