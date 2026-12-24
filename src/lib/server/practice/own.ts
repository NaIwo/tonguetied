// The first exercises of a round, made here from what the learner already has: their flashcards, or
// what they got wrong. They cost nothing and are there at once, while Claude writes the others. Only
// what is certain to have one right answer is used, so there may be fewer, or none.
import { shuffled } from '../../exercises/ask.ts';
import { isSame, withoutArticle, wordsOf } from '../../exercises/compare.ts';
import type { AnswerMode, Exercise, ExerciseKind } from '../../exercises/types.ts';
import { LEVELS } from '../../levels.ts';
import type { Learner, OpenMistake } from '../learner.ts';
import { pairOf } from '../words/keys.ts';
import { wordsForPractice, type PracticeWord } from '../words/reviews.ts';
import { answerOf } from './written.ts';

/** About as many as somebody does while Claude writes. */
const OWN_MAX = 3;
const WRONG_OPTIONS = 2;
const SENTENCE = { min: 4, max: 12 };
const LETTERS = { min: 4, max: 9 };

/** Text that could be more than one meaning, a list or markup. */
const isPlain = (text: string) => text !== '' && !/[*_`[\]<>#\\]/.test(text);
const isOneWord = (text: string) => /^\p{L}[\p{L}\p{M}]+$/u.test(text);
const wordCount = (text: string) => text.trim().split(/\s+/).length;

type Known = PracticeWord & { bare: string };
const isLearning = ({ isInProgress, isNew }: PracticeWord) => isInProgress || isNew;
/** The words a round about them can have. */
export const listLearning = async (courseId: string) =>
	(await wordsForPractice(courseId)).filter(isLearning);

const explain = ({ term, meaning }: Known) => `**${term}**: ${meaning}`;

/** Their meanings have a word in common, so both could be right. */
function isNear(one: Known, other: Known, native: string) {
	if (isSame(one.meaning, other.meaning, native)) return true;
	// Not the "to" of a verb.
	const wordsIn = ({ meaning }: Known) => wordsOf(meaning, native).filter((word) => word.length > 2);
	const words = new Set(wordsIn(one));
	return wordsIn(other).some((word) => words.has(word));
}

/** The sentence on the card with the word taken out. */
export function gapFrom(
	word: Known,
	others: Known[],
	mode: AnswerMode,
	{ learning, native }: { learning: string; native: string }
): Exercise | null {
	const { bare, example, exampleMeaning } = word;
	const length = wordCount(example);
	if (!exampleMeaning || length < SENTENCE.min || length > SENTENCE.max) return null;
	const inExample = wordsOf(example, learning);
	const isOnce = inExample.filter((one) => isSame(one, bare, learning)).length === 1;
	const place = new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${bare}(?![\\p{L}\\p{M}\\p{N}])`, 'u').exec(example);
	// At the start its capital would tell.
	if (!isOnce || !place || !/\p{L}/u.test(example.slice(0, place.index))) return null;
	const wrong = shuffled(
		others.filter(
			(other) =>
				other.kind === word.kind &&
				other.article === word.article &&
				!isSame(other.bare, bare, learning) &&
				!inExample.some((one) => isSame(one, other.bare, learning)) &&
				!isNear(word, other, native)
		)
	).slice(0, WRONG_OPTIONS);
	if (mode === 'choose' && (word.kind === 'other' || wrong.length < WRONG_OPTIONS)) return null;
	return {
		...{ kind: 'gap', target: { name: bare }, why: explain(word), fromCard: true },
		before: example.slice(0, place.index),
		after: example.slice(place.index + bare.length),
		meaning: exampleMeaning,
		// Whoever types could think of another word that says the same.
		cue: mode === 'type' ? `${[...bare][0]}…` : '',
		options: shuffled([bare, ...wrong.map((other) => other.bare)]),
		accepted: [bare]
	};
}

/** The letters of a word, to be put in order. */
export function lettersFrom(word: Known): Exercise | null {
	const { bare, meaning } = word;
	const letters = [...bare];
	if (letters.length < LETTERS.min || letters.length > LETTERS.max) return null;
	let tiles = shuffled(letters);
	for (let tries = 0; tiles.join('') === bare && tries < 10; tries++) tiles = shuffled(letters);
	if (tiles.join('') === bare) return null;
	const about = { target: { name: bare }, why: explain(word), fromCard: true } as const;
	return { kind: 'build', ...about, meaning, isWord: true, tiles, accepted: [bare] };
}

/**
 * What they said in a lesson, if a single word made it wrong. A wrong answer to an exercise can be a
 * good sentence that only did not mean what was asked.
 */
export function mistakeFrom(mistake: OpenMistake, mode: AnswerMode, language: string): Exercise | null {
	if (!mistake.isFromLesson) return null;
	const [wrong, right] = [mistake.wrong, mistake.right].map((text) => text.trim().split(/\s+/));
	if (!wrong || !right || right.length < 3 || right.length > SENTENCE.max) return null;
	const places = right.flatMap((word, at) => (isSame(word, wrong[at] ?? '', language) ? [] : [at]));
	const [at] = places;
	if (at === undefined || places.length > 1 || wrong.length !== right.length) return null;
	const core = /[\p{L}\p{N}](?:.*[\p{L}\p{N}])?/u;
	const [theirs, meant] = [wrong[at], right[at]].map((word) => core.exec(word ?? '')?.[0] ?? '');
	if (!theirs || !meant || !isPlain(mistake.wrong) || !isPlain(mistake.right)) return null;
	const isThere = (words: string[], word: string) => words.some((one) => isSame(one, word, language));
	if (isThere(right, theirs) || isThere(wrong, meant) || !mistake.why) return null;
	const about = { target: { name: '', mistakes: mistake.ids }, why: mistake.why, meaning: '' };
	if (mode === 'type')
		return { kind: 'fix', ...about, words: wrong, wrong: at, options: [], accepted: [meant] };
	const [before = '', after = ''] = right
		.with(at, right[at]?.replace(meant, () => '\n') ?? '')
		.join(' ')
		.split('\n');
	const options = shuffled([theirs, meant]);
	return { kind: 'gap', ...about, before, after, cue: '', options, accepted: [meant] };
}

type Wanted = {
	mode: AnswerMode;
	/** What they would like and what makes sense at their level. */
	kinds: readonly ExerciseKind[];
	/** How many exercises the round will have. */
	length: number;
	/** Set when the round is about them. */
	mistakes?: OpenMistake[];
	/** The round is about their words, so there should be nothing else in it. */
	isAboutWords?: boolean;
	recent: Exercise[];
};

export async function ownExercises(learner: Learner, wanted: Wanted): Promise<Exercise[]> {
	const { mode, kinds, length, mistakes, isAboutWords = false, recent } = wanted;
	const max = isAboutWords ? length : Math.min(OWN_MAX, Math.floor(length / 2));
	const [language, native] = [learner.learning.code, learner.native.code];
	const had = new Set(recent.map(answerOf));

	if (mistakes)
		return shuffled(mistakes)
			.flatMap((mistake) => mistakeFrom(mistake, mode, language) ?? [])
			.filter((one) => kinds.includes(one.kind) && !had.has(answerOf(one)))
			.slice(0, max);

	const known = (await wordsForPractice(learner.courseId)).flatMap((word): Known[] => {
		if (!isPlain(word.meaning)) return [];
		const one = pairOf(word.term, language) ?? [withoutArticle(word.term, language)];
		return one.filter(isOneWord).map((bare) => ({ ...word, bare }));
	});
	const isRecent = ({ bare }: Known) => recent.some(({ target }) => isSame(target.name, bare, language));
	if (isAboutWords) return fromWords(known, isRecent, { mode, kinds, length, language, native });
	const own: Exercise[] = [];
	// Spelling with tiles is for those who still learn what words look like.
	const isBeginner = LEVELS.indexOf(learner.level) <= LEVELS.indexOf('A2');
	let hasLetters = !isBeginner || !kinds.includes('build');
	for (const word of shuffled(known.filter((word) => word.isInProgress && !isRecent(word)))) {
		if (own.length >= max) break;
		const gap = kinds.includes('gap') ? gapFrom(word, known, mode, { learning: language, native }) : null;
		const letters = hasLetters ? null : lettersFrom(word);
		// The letters rather for a word without a sentence, but not only when there is one.
		const exercise = own.length === 1 && letters ? letters : (gap ?? letters);
		if (!exercise) continue;
		if (exercise === letters) hasLetters = true;
		own.push(exercise);
	}
	return own;
}

/**
 * A whole round of their words: each of them once, and then again in another way. Those they have not
 * just had come first.
 */
function fromWords(
	known: Known[],
	isRecent: (word: Known) => boolean,
	{ mode, kinds, length, language, native }: Pick<Wanted, 'mode' | 'kinds' | 'length'> & Record<'language' | 'native', string>
) {
	const learning = shuffled(known.filter(isLearning)).toSorted(
		(a, b) => Number(isRecent(a)) - Number(isRecent(b))
	);
	const ways = learning.map((word) => {
		const gap = kinds.includes('gap') ? gapFrom(word, known, mode, { learning: language, native }) : null;
		return [gap, kinds.includes('build') ? lettersFrom(word) : null].filter((one) => one !== null);
	});
	return [...ways.flatMap(([one]) => one ?? []), ...ways.flatMap(([, other]) => other ?? [])].slice(0, length);
}
