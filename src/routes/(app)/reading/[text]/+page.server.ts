import { error, fail, redirect } from '@sveltejs/kit';
import { examplesIn, phrasesIn, sentenceWith } from '#lib/phrases.ts';
import {
	EASIER_MAX,
	Glossary,
	NOTE_KINDS,
	paragraphsOf,
	QUESTION_MAX,
	QUOTE_MAX,
	sentenceAt,
	speakersIn,
	type NoteKind
} from '#lib/reading.ts';
import { ClaudeError, explainFailure } from '#lib/server/claude.ts';
import { currentJob, lastFailure, onlyOnce } from '#lib/server/jobs.ts';
import { explainedIn, type Learner } from '#lib/server/learner.ts';
import { claudeLimit, lookUpLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import {
	addNote,
	addText,
	countPages,
	deleteText,
	findText,
	finishText,
	getBody,
	getPage,
	listNotes,
	removeNote,
	setPosition,
	type Text,
	type TextPage
} from '#lib/server/reading/store.ts';
import { locate } from '#lib/server/reading/glosses.ts';
import { findUnit } from '#lib/path.ts';
import { knownSoFar } from '#lib/server/path.ts';
import { findOnPage, newOn } from '#lib/server/reading/known.ts';
import {
	findMeaning,
	glossJob,
	lookUp,
	noteJob,
	startGlosses,
	startNote,
	startWriting,
	textJob,
	wishBehind
} from '#lib/server/reading/writer.ts';
import { readForm } from '#lib/server/request.ts';
import { requireLearner } from '#lib/server/user.ts';
import { nextStep } from '#lib/server/ways.ts';
import { watchWork } from '#lib/server/works.ts';
import { findSaved, isId, levelsOf } from '#lib/server/words/store.ts';
import { saveFound } from '#lib/server/words/writer.ts';
import { field, textError } from '#lib/validation.ts';
import { TERM_MAX, TEXT_MAX } from '#lib/words.ts';
import type { Actions, PageServerLoad } from './$types';

/** "Don't mark my words", in this browser. */
const PLAIN = 'plain-texts';

async function requireText(locals: App.Locals, id: string) {
	const learner = await requireLearner(locals);
	const text = await findText(learner.courseId, id);
	if (!text) error(404);
	return { learner, text };
}

export const load: PageServerLoad = async ({ locals, params, url, cookies }) => {
	const { learner, text } = await requireText(locals, params.text);
	const about = {
		id: text.id,
		title: text.title,
		/** What was asked for. */
		about: (text.request && 'about' in text.request && text.request.about) || '',
		sources: text.sources,
		/** They have brought it, so nobody has made it as hard as they need it. */
		isBrought: !text.request,
		character: learner.teacherStyle,
		learning: learner.learning,
		native: learner.native.code,
		explainedIn: explainedIn(learner).code
	};
	// Before the pages: a job that ends in between would otherwise leave them unseen.
	const writing = currentJob(textJob(text.id));
	const pages = await countPages(text.id);
	const asked = Math.trunc(Number(url.searchParams.get('page'))) || text.position;
	const number = Math.max(1, Math.min(pages, asked));
	const page = pages ? await getPage(text.id, number) : null;
	const work = await watchWork('text', text.id, page !== null);
	if (!page) {
		const canRetry = Boolean(text.request);
		return { ...about, writing, ...work, canRetry, canBeEasier: false, isFinished: false, next: null, more: null, speakers: [], newHere: [], page: null };
	}
	// The address has to say which page it is, for going back and for another tab. After a form
	// without JavaScript it does not, and must stay as it is.
	const isAction = [...url.searchParams.keys()].some((key) => key.startsWith('/'));
	if (pages > 1 && !isAction && url.searchParams.get('page') !== String(number))
		redirect(303, `/reading/${text.id}?page=${number}`);
	await setPosition(text.id, number);
	const wish = await wishBehind(text);
	return {
		...about,
		writing: null,
		...work,
		canBeEasier: isEasierPossible(learner, text, pages),
		isPlain: Boolean(cookies.get(PLAIN)),
		isFinished: Boolean(text.finishedAt),
		next: text.finishedAt && number === pages ? await nextStep(learner, 'reading', text.unit) : null,
		/** Another one like it, unless they have brought it themselves. */
		more: wish && { fields: fieldsOf(wish, text.unit), isStory: wish.kind === 'story' },
		/** Everybody who speaks, so that they sound the same on every page. In a book only on this one. */
		speakers: speakersIn(pages > 1 && pages <= EASIER_MAX ? await getBody(text.id) : page.body),
		/** What a beginner has never been shown. What it means here comes with the other explanations. */
		newHere: text.request ? newOn(page, await knownSoFar(learner, findUnit(text.unit)), learner.learning.code) : [],
		page: { ...(await describePage(learner, page)), pages }
	};
};

/** What was asked for, as the form for a new text has it. */
function fieldsOf(
	{ about, length, kind, ease }: NonNullable<Awaited<ReturnType<typeof wishBehind>>>,
	unit: string | null
): [name: string, value: string][] {
	return Object.entries({ unit: unit ?? '', about, length, kind, ease }).filter(
		(one): one is [string, string] => one[1] !== undefined
	);
}

/** What was written for a beginner cannot get any easier. */
const isEasierPossible = ({ level }: Learner, { request }: Text, pages: number) =>
	pages > 0 && pages <= EASIER_MAX && !(request && level === 'A1');

async function describePage(learner: Learner, page: TextPage) {
	const glossing = currentJob(glossJob(page.id));
	const asking = currentJob(noteJob(page.textId));
	const notes = await listNotes(page.id);
	const paragraphs = paragraphsOf(page.body, learner.learning.code);
	/** What can be saved from an answer, by the note. */
	const phrases = new Map(
		notes.map(({ id, kind, answer }) => {
			const found = kind === 'rephrase' || kind === 'question' ? phrasesIn(answer ?? '') : [];
			const uses = new Map(
				examplesIn(answer ?? '').map(({ term, meaning }) => [phrasesIn(`**${term}**`)[0], meaning])
			);
			return [
				id,
				kind === 'rephrase' && uses.size
					? found.filter((term) => uses.has(term)).map((term) => ({ term, use: uses.get(term) }))
					: found.map((term) => ({ term }))
			] as const;
		})
	);
	const { known, saved } = await findOnPage(learner, page, paragraphs, [
		...notes.map(({ quote }) => quote),
		...[...phrases.values()].flat().map(({ term }) => term)
	]);
	return {
		number: page.number,
		body: page.body,
		paragraphs,
		glosses: page.glosses,
		tones: page.tones,
		isExplained: page.isExplained,
		glossing,
		glossFailure: lastFailure(glossJob(page.id)),
		asking,
		failure: lastFailure(noteJob(page.textId)),
		/** The words of the page that are in the vocabulary, by where they start. */
		known,
		levels: await levelsOf([...new Set([...known.values(), ...saved.values()])]),
		saved,
		notes: notes.map((note) => ({
			...note,
			phrases: (phrases.get(note.id) ?? []).map((one) => ({ ...one, isSaved: saved.has(one.term) }))
		}))
	};
}

/** The page an action is about; the form says which, as another one may be open elsewhere. */
async function requirePage(locals: App.Locals, id: string, data: FormData) {
	const { learner, text } = await requireText(locals, id);
	const page = await getPage(text.id, Number(field(data, 'page')) || text.position);
	if (!page) error(404);
	return { learner, text, page };
}

const clean = (text: string) => text.replace(/\r\n/g, '\n').trim();

/** Where the passage is. Without JavaScript it was typed, so it has to be looked for. */
function placeOf(data: FormData, body: string) {
	const quote = clean(field(data, 'quote'));
	const start = Number(field(data, 'start') || -1);
	if (Number.isSafeInteger(start) && start >= 0 && body.startsWith(quote, start))
		return { quote, start };
	const [lower, wanted] = [body.toLowerCase(), quote.toLowerCase()];
	// Some letters get longer, and then the places are not the same.
	const text = lower.length === body.length ? lower : body;
	const place = [locate(body, quote), locate(text, wanted), text.indexOf(wanted)].find((at) => at >= 0);
	return { quote: place === undefined ? quote : body.slice(place, place + quote.length), start: place ?? -1 };
}

const contextOf = ({ body }: TextPage, start: number, language: string) => {
	const paragraph = paragraphsOf(body, language).findLast((one) => one.start <= start);
	return paragraph ? sentenceAt(paragraph, start, language).text : '';
};

export const actions: Actions = {
	/** Tries again to write a text that has been asked for. */
	again: async ({ locals, params }) => {
		const { learner, text } = await requireText(locals, params.text);
		if (!text.request || (await countPages(text.id))) return;
		if (!claudeLimit.hit(learner.userId)) return fail(429, { error: TOO_MANY_REQUESTS });
		startWriting(text);
	},

	/** Has a word explained, or a few together. */
	look: async ({ request, locals, params }) => {
		const data = await readForm(request);
		const { learner, page } = await requirePage(locals, params.text, data);
		const { quote, start } = placeOf(data, page.body);
		const lookError = textError(quote, TERM_MAX, 'a word');
		if (lookError || start < 0) return fail(400, { lookError: lookError ?? 'It is not on this page.' });
		const known = new Glossary(page.glosses).find(start, quote);
		if (known) return { gloss: known };
		const before = await findMeaning(learner, page, { start, text: quote });
		if (before) return { gloss: before };
		if (!lookUpLimit.hit(learner.userId)) return fail(429, { lookError: TOO_MANY_REQUESTS });
		try {
			const gloss = await lookUp(learner, page, { start, text: quote });
			return gloss ? { gloss } : fail(404, { lookError: 'There is nothing to say about it.' });
		} catch (error) {
			if (!(error instanceof ClaudeError)) throw error;
			return fail(502, { lookError: explainFailure(error) });
		}
	},

	/** Has the words of the page explained. */
	words: async ({ request, locals, params }) => {
		const data = await readForm(request);
		const { learner, text, page } = await requirePage(locals, params.text, data);
		if (page.isExplained || currentJob(glossJob(page.id))) return { words: true };
		if (!claudeLimit.hit(learner.userId)) return fail(429, { wordsError: TOO_MANY_REQUESTS });
		startGlosses(learner, text.title, page);
		return { words: true };
	},

	/** Asks about a passage: with one of the buttons, or in the learner's own words. */
	note: async ({ request, locals, params }) => {
		const data = await readForm(request);
		const { learner, text, page } = await requirePage(locals, params.text, data);
		const { quote, start } = placeOf(data, page.body);
		const question = field(data, 'question').trim();
		const kind = NOTE_KINDS.find((one) => one === field(data, 'kind')) ?? 'question';
		const failed = { quote, question, kind: kind as NoteKind };
		const quoteError =
			textError(quote, QUOTE_MAX, 'a word or a passage') ??
			(start < 0 ? 'It is not on this page.' : undefined);
		const questionError =
			kind === 'question' ? textError(question, QUESTION_MAX, 'a question') : undefined;
		if (quoteError || questionError) return fail(400, { ...failed, quoteError, questionError });
		if (currentJob(noteJob(text.id)))
			return fail(409, { ...failed, questionError: 'Wait for the last answer first.' });
		if (!claudeLimit.hit(learner.userId))
			return fail(429, { ...failed, questionError: TOO_MANY_REQUESTS });
		const asked = kind === 'question' ? question : '';
		const id = await addNote(page.id, { start, quote, kind, question: asked });
		if (startNote(learner, text.id, page, id)) return;
		// Another one was quicker.
		await removeNote(page.id, id);
		return fail(409, { ...failed, questionError: 'Wait for the last answer first.' });
	},

	noteAgain: async ({ request, locals, params }) => {
		const data = await readForm(request);
		const { learner, text, page } = await requirePage(locals, params.text, data);
		const id = field(data, 'note');
		if (!(await listNotes(page.id)).some((note) => note.id === id && !note.answer)) return;
		if (!claudeLimit.hit(learner.userId)) return fail(429, { saveError: TOO_MANY_REQUESTS });
		startNote(learner, text.id, page, id);
	},

	removeNote: async ({ request, locals, params }) => {
		const data = await readForm(request);
		const { page } = await requirePage(locals, params.text, data);
		const id = field(data, 'note');
		if (isId(id)) await removeNote(page.id, id);
	},

	/** Saves a word: from the page, or from an answer. */
	save: async ({ request, locals, params }) => {
		const data = await readForm(request);
		const { learner, text, page } = await requirePage(locals, params.text, data);
		const term = field(data, 'term').replace(/\s+/g, ' ').trim();
		const saveError = textError(term, TERM_MAX, 'a word');
		if (saveError) return fail(400, { saveError });
		const noteId = field(data, 'note');
		const note = noteId && (await listNotes(page.id)).find(({ id }) => id === noteId);
		const context = note
			? sentenceWith(note.answer ?? '', term)
			: contextOf(page, Number(field(data, 'start')) || 0, learner.learning.code);
		const meaning = field(data, 'meaning').trim().slice(0, TEXT_MAX);
		await saveFound(learner, [{ term, meaning, context, textId: text.id }]);
		const id = (await findSaved(learner, [term])).get(term);
		return { saved: id ? { term, id } : undefined };
	},

	marks: async ({ request, locals, params, cookies, url }) => {
		await requireText(locals, params.text);
		const place = { path: '/reading', secure: url.protocol === 'https:' };
		if (field(await readForm(request), 'marks') === 'on') cookies.delete(PLAIN, place);
		else cookies.set(PLAIN, '1', { ...place, maxAge: 365 * 24 * 60 * 60 });
	},

	/** They have read it. It leaves Today and counts for the unit. */
	finish: async ({ locals, params }) => {
		await finishText((await requireText(locals, params.text)).text.id);
	},

	easier: async ({ locals, params }) => {
		const { learner, text } = await requireText(locals, params.text);
		const { courseId, userId } = learner;
		if (!isEasierPossible(learner, text, await countPages(text.id))) return;
		if (!claudeLimit.hit(userId)) return fail(429, { textError: TOO_MANY_REQUESTS });
		const request = { easier: text.id };
		const id = await onlyOnce(`easier ${text.id}`, async () => {
			const id = await addText(courseId, request, text.unit);
			startWriting({ id, courseId, request });
			return id;
		});
		redirect(303, `/reading/${id}`);
	},

	delete: async ({ locals, params }) => {
		await deleteText((await requireLearner(locals)).courseId, params.text);
		redirect(303, '/reading');
	}
};
