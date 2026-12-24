// What the words of a course have been found to mean, and what has been written about them. Only a word
// that is the same wherever it stands is explained in another sentence without asking again, as the
// wrong meaning is worse than another question. Claude says which words are like that.
import { paragraphsOf, sentenceAt, type Gloss, type Passage } from '../reading.ts';
import { recall, remember, type Answered, type Origin, type Question } from './answers.ts';
import type { Learner } from './learner.ts';
import type { Explained } from './reading/glosses.ts';
import { lookUpPrompt } from './reading/prompts.ts';
import type { words, WordDraft } from './schema.ts';
import type { WrittenWord } from './words/drafts.ts';
import { formOf, wordKey } from './words/keys.ts';
import { completionPrompt } from './words/prompts.ts';
import { cleanDraft, listTopics, TOPICS_SHOWN } from './words/store.ts';

/** How often Claude has found nothing else that the word can be. 0 once it has found something. */
export type Meaning = Omit<Gloss, 'start' | 'text'> & { times: number };
/** Once is not enough: in one answer out of ten, Claude forgets that "carta" can be a menu. */
const SURE_AFTER = 2;

const lower = (text: string) => text.normalize('NFC').toLowerCase();

/** As it is written, as "все" and "всё" are not the same. A capital makes another word of it in German. */
const spelled = (text: string, { learning }: Learner) =>
	learning.code === 'de' && /^\p{Lu}/u.test(text) ? `^${lower(text)}` : lower(text);

const parts = (meaning: string) => lower(meaning).split(/[,;/]/).map((one) => one.trim());
const isSimilar = (one: string, other: string) =>
	parts(one).some((part) => parts(other).includes(part));

const forMeanings = (learner: Learner) => [lookUpPrompt(learner), learner.helperModel];

/** What it means in any sentence. */
export const meaningOf = (learner: Learner, text: string): Question => ({
	about: ['meaning', ...forMeanings(learner), spelled(text, learner)],
	courseId: learner.courseId
});

const SENTENCE_ENOUGH = 25;
const AROUND = 300;
export function around(body: string, { start, text }: Passage): [string, string] {
	const end = start + text.length;
	return [
		body.slice(Math.max(0, start - AROUND), start).toWellFormed(),
		body.slice(end, end + AROUND).toWellFormed()
	];
}

/** One word in its sentence, or with more around it if the sentence says little. */
export function placeOf(
	learner: Learner,
	body: string,
	word: Passage,
	paragraphs = paragraphsOf(body, learner.learning.code)
): Question {
	const paragraph = paragraphs.findLast(({ start }) => start <= word.start);
	const sentence = paragraph && sentenceAt(paragraph, word.start, learner.learning.code);
	const where =
		sentence && sentence.text.length >= SENTENCE_ENOUGH
			? [sentence.text, word.start - sentence.start]
			: around(body, word);
	return {
		about: ['place', ...forMeanings(learner), word.text, ...where],
		courseId: learner.courseId
	};
}

/** What was found at a place. An expression can begin before the word. */
export type Placed = Omit<Gloss, 'start'> & { offset: number };

type Page = { textId: string; body: string };

/** For when a sentence of an explained page comes again on another one. */
export function rememberPlaces(learner: Learner, page: Page, glosses: Gloss[]) {
	const { body } = page;
	const paragraphs = paragraphsOf(body, learner.learning.code);
	const words = paragraphs.flatMap(({ tokens }) => tokens).filter(({ isWord }) => isWord);
	return remember(
		glosses.flatMap(({ start, ...found }) =>
			words
				.filter((word) => word.start >= start && word.start + word.text.length <= start + found.text.length)
				.map((word) => ({
					question: placeOf(learner, body, word, paragraphs),
					answer: { ...found, offset: start - word.start } satisfies Placed,
					from: page
				}))
		)
	);
}

/** What a word means in every sentence, if that is certain by now. */
export const sureMeaning = ({ times, ...meaning }: Meaning) => (times >= SURE_AFTER ? meaning : null);

/** Learns from an answer about one sentence. What has been something else once is never certain again. */
export async function learnMeaning(learner: Learner, page: Page, text: string, gloss: Explained) {
	const question = meaningOf(learner, text);
	const [before] = await recall<Meaning>([question]);
	const { base, meaning, note, isUsual } = gloss;
	const agrees =
		isUsual &&
		gloss.text === text &&
		(!before || (lower(before.base) === lower(base) && isSimilar(before.meaning, meaning)));
	const times = agrees && before?.times !== 0 ? (before?.times ?? 0) + 1 : 0;
	const answer: Meaning = times ? { base, meaning, note, times } : { base: '', meaning: '', note: '', times };
	// That it can be something else says nothing about a text, and is worth knowing without it.
	await remember([{ question, answer, from: times ? page : undefined }]);
}

type Draft = Pick<typeof words.$inferSelect, 'term' | 'meaning' | 'context' | 'textId' | 'lessonId'>;

const forEntries = (learner: Learner) => [completionPrompt(learner), learner.helperModel];
const entryOf = (learner: Learner, form: string): Question => ({
	about: ['entry', ...forEntries(learner), form],
	courseId: learner.courseId
});
const formIn = ({ learning }: Learner, term: string) => formOf(wordKey(term, learning.code));

/** The very same word, saved from the very same place or with the same meaning. */
const foundOf = (learner: Learner, { term, meaning, context }: Draft): Question => ({
	about: ['found', ...forEntries(learner), term, meaning, meaning ? '' : context],
	courseId: learner.courseId
});

const questionsAbout = (learner: Learner, draft: Draft) => [
	foundOf(learner, draft),
	entryOf(learner, formIn(learner, draft.term))
];
export const questionsOf = (learner: Learner, drafts: Draft[]) =>
	drafts.flatMap((draft) => questionsAbout(learner, draft));

/** What there is to know about each word already, in their order. */
export async function recallEntries(learner: Learner, drafts: Draft[]): Promise<(WordDraft | undefined)[]> {
	const [found, topics] = await Promise.all([
		recall<WordDraft>(questionsOf(learner, drafts)),
		listTopics(learner.courseId, TOPICS_SHOWN)
	]);
	return drafts.map(({ meaning, context }, index) => {
		const [same, usual] = found.slice(index * 2, index * 2 + 2);
		// Without a meaning, only Claude can tell from the sentence whether it is this word.
		const isClear = meaning || !context;
		const fits = usual && isClear && (!meaning || isSimilar(usual.meaning, meaning));
		const entry = same ?? (fits ? usual : undefined);
		if (!entry) return;
		return { ...entry, topic: topics.find((topic) => lower(topic) === lower(entry.topic)) ?? entry.topic };
	});
}

/**
 * Under every form that says which word it is. It does not say what the word means in a text: that
 * "el vino" is wine is no help with "Ana vino tarde".
 */
const entriesOf = (
	learner: Learner,
	word: WordDraft,
	{ from, asked = word.term }: { from?: Origin; asked?: string } = {}
): Answered[] => {
	const { key, forms: verbs = [] } = wordKey(word.term, learner.learning.code);
	const forms = [formIn(learner, word.term), formIn(learner, asked), ...verbs];
	// "essen" is not "das Essen".
	if (learner.learning.code !== 'de') forms.push(key);
	return forms.map((form) => ({ question: entryOf(learner, form), answer: word, from }));
};

/** What was found in a sentence can have that sentence in it, so it is only kept as long as that is. */
export const rememberEntries = (learner: Learner, written: { draft: Draft; word: WrittenWord }[]) =>
	remember(
		written.flatMap(({ draft, word }) => {
			// With a meaning of their own, what they have written stays as it is.
			const { term, meaning, context, textId, lessonId } = draft;
			if (context && !textId && !lessonId) return [];
			const entry = cleanDraft(meaning ? { ...word, term, meaning } : word);
			return [
				{ question: foundOf(learner, draft), answer: entry, from: draft },
				...(word.isUsual ? entriesOf(learner, entry, { from: draft, asked: term }) : [])
			];
		})
	);

/** Words that were proposed, for when one is saved later. */
export const rememberProposed = (learner: Learner, written: WrittenWord[]) =>
	remember(
		written.filter(({ isUsual }) => isUsual).flatMap((word) => entriesOf(learner, cleanDraft(word)))
	);
