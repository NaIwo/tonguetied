// What there is to say aloud in a round: words they have trouble with, pairs of words that differ in
// one sound, and words and sentences they are learning anyway. All of it is made here, for nothing. Only
// what the words are mixed up with is asked for, which nobody waits for.
import type { Cookies } from '@sveltejs/kit';
import { shuffled } from '../../exercises/ask.ts';
import { isSame, withoutArticle } from '../../exercises/compare.ts';
import type { Aloud, Exercise } from '../../exercises/types.ts';
import { canJudge } from '../ear/judge.ts';
import { prepareMixUps } from '../ear/mix-ups.ts';
import { pairsFor, type SoundPair } from '../ear/pairs.ts';
import {
	countDueWords,
	listHardWords,
	listOpenMistakes,
	type HardWord,
	type Learner
} from '../learner.ts';
import { isQuiet } from '../quiet.ts';
import { pairOf } from '../words/keys.ts';
import { wordsForPractice } from '../words/reviews.ts';

const WORDS_MAX = 12;
/** Of what is due, in one round. */
const DUE_MAX = 20;
/** One of so many is a pair, for each sound they mix up. In fewer than that there is one now and then. */
const PER_PAIR = 4;
/** In a mix with other kinds. */
const IN_A_MIX = { from: 8, few: 1, some: 2 };
export const aloudInMix = (length: number) => (length < IN_A_MIX.from ? IN_A_MIX.few : IN_A_MIX.some);

const wordCount = (text: string) => text.trim().split(/\s+/).length;
/** Nothing in it that nobody would say, such as a second form, a remark or markup. */
const isSayable = (text: string) => /\p{L}{2}/u.test(text) && !/[()[\]{}<>/\\|*_`#=~]|\.\.\.|…/.test(text);

/** As it is written in what they said: German has capitals inside of sentences. */
function spelled(word: string, said: string) {
	const at = said.normalize('NFC').toLowerCase().indexOf(word);
	return at > 0 || said.length === word.length ? said.normalize('NFC').slice(at, at + word.length) : word;
}

const say = (text: string, meaning = '', name = text): Aloud => ({
	...{ kind: 'aloud', target: { name }, why: '' },
	...{ text, meaning }
});

const asPair = ({ words }: SoundPair): Aloud => ({
	...say(words.join(', '), '', words.join(' / ')),
	isPair: true
});

type Material = {
	hard: HardWord[];
	words: { term: string; meaning: string; example: string; exampleMeaning: string; isInProgress: boolean }[];
	/** What they should have said. */
	corrected: string[];
	recent: Exercise[];
	/** Nothing else, as long as there is any. */
	isOnlyDue?: boolean;
	language: string;
	native: string;
};

/** The exercises for a round, with the most pressing first. There may be fewer. */
export function planAloud(count: number, material: Material): Aloud[] {
	const { hard, words, corrected, recent, isOnlyDue, language, native } = material;
	const same = (one: string, other: string) => isSame(one, other, language);
	const had = recent.flatMap((one) => (one.kind === 'aloud' ? one.text : []));
	const isNew = (one: Aloud) => !had.some((text) => same(text, one.text));

	// The word by itself, and in its sentence once that has worked.
	const weak = hard.map(({ word, said, step }): Aloud => {
		const known = words.find(({ term }) => same(withoutArticle(term, language), word));
		const inSentence = step > 0 && isSayable(said) && wordCount(said) > 1 && wordCount(said) <= WORDS_MAX;
		if (inSentence) return say(said, '', word);
		return say(known && isSayable(known.term) ? known.term : spelled(word, said), known?.meaning, word);
	});
	const isDue = new Set(hard.flatMap(({ word, isDue }) => (isDue ? [word] : [])));
	const due = weak.filter(({ target }) => isDue.has(target.name));

	const mixedUp = new Set(hard.flatMap(({ sounds }) => sounds.flatMap(({ contrast }) => contrast ?? [])));
	const pairs = shuffled(pairsFor(language, native));
	const isTurn = mixedUp.size > 0 || Math.random() < 0.5;
	const twins = [
		...pairs.filter(({ contrast }) => mixedUp.has(contrast)),
		...pairs.filter(({ contrast }) => !mixedUp.has(contrast))
	]
		// One pair for each sound.
		.filter(({ contrast }, index, all) => all.findIndex((one) => one.contrast === contrast) === index)
		.map(asPair)
		.filter(isNew)
		.slice(0, count < PER_PAIR ? Number(isTurn) : Math.floor(count / PER_PAIR));

	const learning = shuffled(words).toSorted((a, b) => Number(b.isInProgress) - Number(a.isInProgress));
	const sentences = [
		...learning.map(({ example, exampleMeaning }) => say(example, exampleMeaning)),
		...shuffled(corrected).map((text) => say(text))
	].filter(({ text }) => isSayable(text) && wordCount(text) > 2 && wordCount(text) <= WORDS_MAX);
	const terms = learning
		.flatMap(({ term, meaning }) => (pairOf(term, language) ?? [term]).map((one) => say(one, meaning)))
		.filter(({ text }) => isSayable(text));

	const chosen: Aloud[] = [];
	const add = (some: Aloud[], most = count) => {
		for (const one of some.slice(0, most)) {
			if (chosen.length >= count) return;
			if (!chosen.some(({ text }) => same(text, one.text))) chosen.push(one);
		}
	};
	const [newSentences, newTerms] = [sentences.filter(isNew), terms.filter(isNew)];
	if (isOnlyDue && due.length) {
		add(due);
		return chosen;
	}
	add(due, Math.max(1, count - twins.length));
	add(twins);
	const half = Math.ceil((count - chosen.length) / 2);
	add(newSentences, half);
	add(newTerms, half);
	// Rather something they have just had than less than they asked for.
	for (const more of [weak, newSentences, newTerms, sentences, terms, pairs.map(asPair)]) add(more);
	return chosen;
}

export async function aloudExercises(
	learner: Learner,
	count: number,
	recent: Exercise[],
	isOnlyDue = false
) {
	const { courseId, learning, native } = learner;
	const [hard, words, mistakes] = await Promise.all([
		listHardWords(courseId),
		wordsForPractice(courseId),
		listOpenMistakes(courseId)
	]);
	const corrected = mistakes.flatMap(({ isFromLesson, right }) => (isFromLesson ? right : []));
	const languages = { language: learning.code, native: native.code };
	const material = { hard, words, corrected, recent, isOnlyDue, ...languages };
	const plan = planAloud(isOnlyDue ? Math.max(count, DUE_MAX) : count, material);
	await prepareMixUps(learner, plan.map(({ text }) => text));
	return plan;
}

/**
 * What there is to say again today: how many words were off and are due, and the form that starts a
 * round with only them. Null when there are none, nobody listens or they cannot talk now.
 */
export async function aloudDue({ userId, courseId, learning }: Learner, cookies: Cookies) {
	if (isQuiet(cookies) || !(await canJudge(userId, learning.code))) return null;
	const words = await countDueWords(courseId);
	return words ? { words, action: '/practice?/start', fields: { kind: 'aloud', only: 'due' } } : null;
}
