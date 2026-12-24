// Which words of a page are in the vocabulary. A form counts once it is explained on the page, as only
// then it is certain which word it is; an expression also when it stands there as it was saved.
import { Glossary, type Paragraph } from '../../reading.ts';
import { newIn, type Known } from '../beginner.ts';
import { wordKey } from '../words/keys.ts';
import { findSaved, type Course } from '../words/store.ts';
import type { TextPage } from './store.ts';

/** "por favor", "a lo mejor", "de vez en cuando" */
const EXPRESSION_MAX = 4;

/** Up to a few words in a row with nothing but a space between them, by where each of them starts. */
function expressionsIn(body: string, { tokens }: Paragraph, language: string) {
	const found: { start: number; text: string }[] = [];
	for (const [first, { start, isWord }] of tokens.entries()) {
		if (!isWord) continue;
		for (let words = 2; words <= EXPRESSION_MAX; words++) {
			const last = tokens[first + 2 * (words - 1)];
			if (!last?.isWord || tokens[first + 2 * words - 3]?.text !== ' ') break;
			const text = body.slice(start, last.start + last.text.length);
			// "la mano" is one word with its article.
			if (wordKey(text, language).key.split(' ').length === words) found.push({ start, text });
		}
	}
	return found;
}

/** The words of a page that somebody who has only just begun has never been shown, once each is explained. */
export function newOn({ body, glosses }: Pick<TextPage, 'body' | 'glosses'>, known: Known | null, language: string) {
	if (!known?.isNew) return [];
	const news = newIn(body, known, language);
	const found = glosses.filter(({ text, asMarked }) => !asMarked && newIn(text, known, language).some((word) => news.includes(word)));
	return found
		.filter(({ base }, index) => found.findIndex((one) => one.base === base) === index)
		.map(({ text, meaning }) => ({ text, means: meaning }));
}

/** The ids of saved words by where they are on the page, and by the phrases that were asked for. */
export async function findOnPage(
	course: Course,
	{ body, glosses }: Pick<TextPage, 'body' | 'glosses'>,
	paragraphs: Paragraph[],
	phrases: string[] = []
) {
	const glossary = new Glossary(glosses);
	const expressions = paragraphs.flatMap((one) => expressionsIn(body, one, course.learning.code));
	const words = paragraphs.flatMap(({ tokens }) => tokens.filter(({ isWord }) => isWord));
	const saved = await findSaved(course, [
		...glosses.map(({ base }) => base),
		...[...words, ...expressions].map(({ text }) => text),
		...phrases
	]);
	const known = new Map<number, string>();
	for (const { start, text } of words) {
		const id = saved.get(glossary.find(start, text)?.base ?? '') ?? saved.get(text);
		if (id) known.set(start, id);
	}
	const places = words.map(({ start }) => start);
	for (const { start, text } of expressions) {
		const id = saved.get(text);
		if (!id) continue;
		for (const place of places) if (place >= start && place < start + text.length) known.set(place, id);
	}
	// What belongs together is marked in one go, with the spaces in it.
	for (const { tokens } of paragraphs)
		for (const [index, { start, text, isWord }] of tokens.entries()) {
			const id = known.get(tokens[index - 1]?.start ?? -1);
			if (!isWord && !text.trim() && id && id === known.get(tokens[index + 1]?.start ?? -1))
				known.set(start, id);
		}
	return { known, saved };
}
