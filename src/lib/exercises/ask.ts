// What a page gets to know about an exercise before it is answered: everything but the answer.
import { CORE, isTyped } from './check.ts';
import type {
	Aloud,
	AnswerMode,
	Build,
	Change,
	Details,
	Dictation,
	Exercise,
	Fix,
	Gap,
	Guess,
	Missing,
	Pair,
	Part,
	Question,
	Reply,
	Say,
	Spot
} from './types.ts';

/** Without what gives the answer away. Options and tiles are empty when it is to be typed. */
type Shown<E extends Exercise, K extends keyof E> = Pick<E, K | Extract<'kind', keyof E>>;
export type Asked =
	| Shown<Gap, 'before' | 'after' | 'meaning' | 'cue' | 'options'>
	| Shown<Build, 'meaning' | 'isWord' | 'tiles'>
	| (Shown<Reply, 'situation' | 'lines' | 'line'> & { options: string[] })
	| Shown<Fix, 'words' | 'meaning' | 'options'>
	| Shown<Change, 'source' | 'instruction' | 'tiles'>
	| Shown<Say, 'meaning' | 'situation' | 'use' | 'tiles'>
	| Shown<Guess, 'clues' | 'options'>
	| (Shown<Pair, 'words'> & { sentences: string[] })
	| (Shown<Question, 'question' | 'isPhrase'> & { options: string[]; part: Part | null })
	| (Shown<Dictation, 'line'> & { tiles: string[] })
	| Shown<Missing, 'line' | 'words' | 'gaps' | 'options'>
	| Shown<Spot, 'line' | 'words'>
	| (Shown<Details, never> & { fields: string[]; part: Part })
	| Shown<Aloud, 'text' | 'meaning' | 'isPair'>;

export function hideAnswer(exercise: Exercise, mode: AnswerMode): Asked {
	const typed = isTyped(exercise, mode);
	const texts = (options: { text: string }[]) => options.map(({ text }) => text);
	switch (exercise.kind) {
		case 'gap': {
			const { kind, before, after, meaning, cue, options } = exercise;
			return { kind, before, after, meaning, cue, options: typed ? [] : options };
		}
		case 'build': {
			const { kind, meaning, isWord, tiles } = exercise;
			return { kind, meaning, isWord, tiles };
		}
		case 'reply': {
			const { kind, situation, lines, line, options } = exercise;
			// What they mean would tell the answer.
			const said = lines.map(({ speaker, text }) => ({ speaker, text }));
			return { kind, situation, lines: said, line, options: texts(options) };
		}
		case 'fix': {
			const { kind, words, meaning, options } = exercise;
			return { kind, words, meaning, options: typed ? [] : options };
		}
		case 'change': {
			const { kind, source, instruction, tiles } = exercise;
			return { kind, source, instruction, tiles: typed ? [] : tiles };
		}
		case 'say': {
			const { kind, meaning, situation, use, tiles } = exercise;
			return { kind, meaning, situation, use, tiles: typed ? [] : tiles };
		}
		case 'guess': {
			const { kind, clues, options } = exercise;
			return { kind, clues, options: typed ? [] : options };
		}
		case 'pair': {
			const { kind, words, sentences } = exercise;
			return { kind, words, sentences: texts(sentences) };
		}
		case 'question': {
			const { kind, question, isPhrase, options, part = null } = exercise;
			return { kind, question, isPhrase, options: texts(options), part };
		}
		case 'dictation': {
			const { kind, line, tiles = [] } = exercise;
			return { kind, line, tiles: mode === 'choose' ? tiles : [] };
		}
		case 'missing': {
			const { kind, line, words, gaps, options } = exercise;
			const left = words.map((word, index) => (gaps.includes(index) ? word.replace(CORE, '_') : word));
			return { kind, line, words: left, gaps, options: mode === 'type' ? [] : options };
		}
		case 'spot':
			return { kind: 'spot', line: exercise.line, words: exercise.words };
		case 'details': {
			const { kind, fields } = exercise;
			const lines = fields.map(({ line }) => line);
			return { kind, fields: fields.map(({ label }) => label), part: [Math.min(...lines), Math.max(...lines)] };
		}
		case 'aloud': {
			const { kind, text, meaning, isPair } = exercise;
			return { kind, text, meaning, isPair };
		}
	}
}

/** Help that leaves something to do. Null where there is nothing to say or it is on the page already. */
export function hintFor(exercise: Exercise, mode: AnswerMode) {
	const start = (text: string) => {
		const [first = '', ...rest] = text.split(' ');
		return rest.length ? `${first} …` : `${[...first][0] ?? ''}…`;
	};
	switch (exercise.kind) {
		case 'build':
			return start(exercise.accepted[0] ?? '');
		case 'gap':
			// The start of the word may be there from the beginning.
			if (exercise.cue === start(exercise.accepted[0] ?? '')) return null;
			return isTyped(exercise, mode) ? start(exercise.accepted[0] ?? '') : null;
		case 'fix':
		case 'change':
		case 'say':
			return isTyped(exercise, mode) || 'tiles' in exercise ? start(exercise.accepted[0] ?? '') : null;
		default:
			return null;
	}
}

/** The same things in another order. Claude puts the right answer first more often than not. */
export function shuffled<T>(items: readonly T[], random = Math.random) {
	const mixed = [...items];
	for (let last = mixed.length - 1; last > 0; last--) {
		const other = Math.floor(random() * (last + 1));
		[mixed[last], mixed[other]] = [mixed[other] as T, mixed[last] as T];
	}
	return mixed;
}
