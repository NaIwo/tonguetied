import { CORE } from '#lib/exercises/check.ts';
import type { Exercise } from '#lib/exercises/types.ts';

/** What is right, as whole sentences to read out, or as few words as there are. */
export function rightAnswer(exercise: Exercise): string {
	switch (exercise.kind) {
		case 'gap':
			return `${exercise.before}${exercise.accepted[0] ?? ''}${exercise.after}`;
		case 'fix': {
			const { words, wrong, accepted } = exercise;
			// The word keeps its comma or full stop.
			const put = (words[wrong] ?? '').replace(CORE, () => accepted[0] ?? '');
			return words.with(wrong, put).join(' ');
		}
		case 'pair':
			return exercise.sentences
				.map(({ text, word }) => text.replace('___', () => exercise.words[word]))
				.join(' ');
		case 'reply':
		case 'question':
			return exercise.options.find(({ wrong }) => !wrong)?.text ?? '';
		case 'missing':
			return exercise.words.join(' ');
		case 'spot': {
			const { words, changed, said } = exercise;
			const saidAt = (index: number) => said[changed.indexOf(index)];
			return words.map((word, index) => word.replace(CORE, (core) => saidAt(index) ?? core)).join(' ');
		}
		case 'aloud':
			return exercise.text;
		case 'details':
			return exercise.fields.map(({ accepted }) => accepted[0] ?? '').join(', ');
		default:
			return exercise.accepted[0] ?? '';
	}
}
