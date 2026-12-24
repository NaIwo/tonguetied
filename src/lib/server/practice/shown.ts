// Whether somebody who has only just begun has been shown all that an exercise is made of. A prompt asks for
// it, but only code can promise it.
import type { Exercise } from '../../exercises/types.ts';
import { isSame } from '../../exercises/compare.ts';
import { newIn, type Known } from '../beginner.ts';
import { answerOf } from './written.ts';

/** All that one has to read in it, and what of that is asked for. The right answer stands in its place. */
function wordsIn(exercise: Exercise): { read: string[]; asked: string[] } {
	switch (exercise.kind) {
		case 'gap': {
			const { before, after, options, accepted } = exercise;
			return { read: [`${before}${accepted[0]}${after}`], asked: [...options, accepted[0] ?? ''] };
		}
		case 'fix': {
			const { words, wrong, options, accepted } = exercise;
			return { read: [words.with(wrong, accepted[0] ?? '').join(' ')], asked: [...options, accepted[0] ?? ''] };
		}
		case 'reply':
			return { read: exercise.lines.map(({ text }) => text), asked: exercise.options.map(({ text }) => text) };
		case 'build':
			return { read: [], asked: exercise.isWord ? exercise.accepted.slice(0, 1) : [exercise.accepted[0] ?? '', ...exercise.tiles] };
		case 'change':
			return { read: [exercise.source], asked: [exercise.accepted[0] ?? '', ...exercise.tiles] };
		case 'say':
			return { read: [], asked: [exercise.accepted[0] ?? '', ...exercise.tiles] };
		case 'guess':
			return { read: exercise.clues, asked: [...exercise.options, exercise.accepted[0] ?? ''] };
		case 'pair':
			return { read: exercise.sentences.map(({ text }) => text), asked: exercise.words };
		default:
			return { read: [], asked: [] };
	}
}

/** A phrase means what it meant when they were shown it, and nothing else, however it is put here. */
export function asShown<One extends Exercise>(exercise: One, { known: { shown }, language }: Limits): One {
	const said = shown.flatMap((one) => [...one.phrases, ...(one.lines ?? [])]);
	const meaningOf = (text: string) => said.find((one) => one.means && isSame(one.text, text, language))?.means;
	const withMeaning = <Text extends { text: string }>(one: Text) => {
		const means = meaningOf(one.text);
		return means ? { ...one, means } : one;
	};
	if (exercise.kind === 'reply')
		return { ...exercise, lines: exercise.lines.map(withMeaning), options: exercise.options.map(withMeaning) };
	const means = 'meaning' in exercise && meaningOf(answerOf(exercise));
	return means ? { ...exercise, meaning: means } : exercise;
}

export type Limits = {
	known: Known;
	language: string;
	/** Names that need no translation: theirs, and whoever is in it. */
	names?: string[];
	/** They wish for it themselves, so there may be words that nobody has shown them, where the meaning stands next to them. */
	isWish?: boolean;
};

/** The words in it that they have never seen, though they would need them. */
export function unseenIn(exercise: Exercise, { known, language, names = [], isWish = false }: Limits) {
	const { read, asked } = wordsIn(exercise);
	const meaning = 'meaning' in exercise ? exercise.meaning : '';
	const speakers = exercise.kind === 'reply' ? exercise.lines.map(({ speaker }) => speaker) : [];
	const free = [...names, ...speakers].join(' ');
	const unseen = (texts: string[]) =>
		texts.flatMap((text) => newIn(text, known, language, { isExact: true, meaning: `${free} ${meaning}` }));
	return [...new Set([...unseen(asked), ...(isWish && meaning ? [] : unseen(read))])];
}

/**
 * As it can be asked, or null if something in it was never shown. The example after a mistake is only left
 * out, as nobody needs it for the answer.
 */
export function onlyShown<One extends Exercise>(exercise: One, limits: Limits): One | null {
	if (unseenIn(exercise, limits).length) return null;
	const { more, ...rest } = exercise;
	if (!more || !newIn(more.said, limits.known, limits.language, { isExact: true, meaning: more.meaning }).length)
		return asShown(exercise, limits);
	return asShown({ ...rest, ...(more.rule && { more: { rule: more.rule, said: '', meaning: '' } }) } as One, limits);
}
