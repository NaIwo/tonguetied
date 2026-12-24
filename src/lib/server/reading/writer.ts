// Has Claude write texts, copy them out of files and explain what is in them. Like in teacher.ts,
// everything that takes long runs as a job.
import { eq } from 'drizzle-orm';
import { findUnit } from '../../path.ts';
import { Glossary, LENGTHS, type Gloss, type Passage } from '../../reading.ts';
import { askOnce, inTurn, recall, remember, type Question } from '../answers.ts';
import { newIn, type Known } from '../beginner.ts';
import { askClaude, ClaudeError, explainFailure, type ClaudeFile, type ClaudeRequest } from '../claude.ts';
import { db } from '../db.ts';
import {
	around,
	learnMeaning,
	meaningOf,
	placeOf,
	rememberPlaces,
	sureMeaning,
	type Meaning,
	type Placed
} from '../dictionary.ts';
import { startJob } from '../jobs.ts';
import { describeLearner, learnerOfCourse, type Learner } from '../learner.ts';
import { describeError } from '../log.ts';
import { describeUnit, knownSoFar } from '../path.ts';
import { notes, texts, type TextRequest } from '../schema.ts';
import { withoutCues } from '../tones.ts';
import { takesTones } from '../voice/natural.ts';
import { startWork } from '../works.ts';
import { readGloss, readGlosses } from './glosses.ts';
import { cleanText, readWritten, splitTitle } from './layout.ts';
import {
	copyPrompt,
	EASIER,
	easierPrompt,
	glossPrompt,
	lookUpPrompt,
	NOTHING,
	notePrompt,
	secondLookPrompt,
	takeKind,
	writerPrompt
} from './prompts.ts';
import { withChanges } from './second-look.ts';
import {
	addGlosses,
	fillText,
	findText,
	getBody,
	getPage,
	listNotes,
	type Text,
	type TextPage
} from './store.ts';

/** Writes the text, or copies it from a file. */
export const textJob = (textId: string) => `text:${textId}`;
export const glossJob = (pageId: string) => `gloss:${pageId}`;
export const noteJob = (textId: string) => `note:${textId}`;

/** What the jobs tell the page meanwhile. */
export type TextSoFar = { title: string; body: string; isSearching?: boolean };
export type NoteSoFar = { id: string; text: string; isSearching?: boolean };

class NoTextError extends Error {}

const explain = (error: unknown) =>
	error instanceof NoTextError ? 'There is no text in it.' : explainFailure(error);

type More = { sources?: string[]; hasCues?: boolean };

async function save(textId: string, learner: Learner, written: string, more: More = {}) {
	const { title, body } = readWritten(cleanText(written));
	if (!body) throw new ClaudeError('failed', 'The text was empty');
	await fillText(textId, learner, { title: more.hasCues ? withoutCues(title) : title, body, ...more });
}

const reportTo = (report: (progress: TextSoFar) => void) => (text: string) =>
	report(readWritten(text));

/** Where every sentence is simple, somebody else reads it once more before they do, see `secondLookPrompt`. */
const isSimple = ({ level }: Learner) => level === 'A1' || level === 'A2';

/**
 * What Claude has written, without what nobody would say. As it was if that cannot be found out. `from`: the text
 * it is made of, if the same could be asked again.
 */
async function lookAgain(learner: Learner, known: Known | null, written: string, from?: { textId: string }) {
	const { learning, userId, courseId, helperModel: model } = learner;
	const news = known ? newIn(withoutCues(written), known, learning.code) : [];
	try {
		const request = {
			...({ user: userId, belongsTo: [courseId], task: 'text', model, effort: 'low', once: true } as const),
			system: secondLookPrompt(learner, known),
			prompt: [
				known?.text,
				news.length && `[Words that are not there, as far as the app can tell]\n${news.join(', ')}`,
				`[The text]\n${written}`
			]
				.filter(Boolean)
				.join('\n\n')
		};
		const { text } = from ? await askOnce(courseId, request, ({ text }) => Boolean(text), from) : await askClaude(request);
		return withChanges(written, text);
	} catch (error) {
		if (error instanceof ClaudeError && error.failure === 'dropped') throw error;
		console.error(describeError(error));
		return written;
	}
}

/** To somebody with a handful of words every other one may be new, so what each means is there at once. */
async function explainAll(textId: string, learner: Learner) {
	const [text, page] = await Promise.all([findText(learner.courseId, textId), getPage(textId, 1)]);
	if (text && page) startGlosses(learner, text.title, page);
}

/** In minutes, as a long one takes longer. */
const sizeOf = (request: TextRequest | null) =>
	request && 'length' in request ? LENGTHS[request.length] : 0;

/** Writes a text that has been asked for. */
export const startWriting = ({
	id,
	courseId,
	request,
	unit: unitId
}: Pick<Text, 'id' | 'courseId' | 'request'> & Partial<Pick<Text, 'unit'>>) =>
	startWork<TextSoFar>(
		{ kind: 'text', id, courseId, size: sizeOf(request) },
		async (report) => {
			const learner = await learnerOfCourse(courseId);
			if (!request) return;
			const { userId, teacherModel: model } = learner;
			const ask = { user: userId, belongsTo: [courseId], task: 'text', model, effort: 'low', once: true } as const;
			const unit = findUnit(unitId ?? null);
			const known = await knownSoFar(learner, unit);
			// In sixty words there is nothing to act.
			const hasCues = !known?.isNew && (await takesTones(userId));
			const isTwice = isSimple(learner);
			/** Nobody begins with sentences that may be others in a moment. */
			const show = reportTo(({ title, body }) => report({ title, body: isTwice ? '' : body }));
			const onText = hasCues ? (text: string) => show(withoutCues(text)) : show;
			const finish = async (text: string, more: More, from?: { textId: string }) => {
				await save(id, learner, isTwice ? await lookAgain(learner, known, text, from) : text, { ...more, hasCues });
				if (known?.isNew) await explainAll(id, learner);
			};
			if ('easier' in request) {
				const original = await findText(courseId, request.easier);
				if (!original) throw new NoTextError();
				const system = easierPrompt(learner, easierLevel(learner, original), hasCues, known);
				const prompt = `${known ? `${known.text}\n\n` : ''}[The text]\n# ${original.title}\n\n${await getBody(original.id)}`;
				const again = { ...ask, system, prompt, onText, timeout: LONG };
				const isGood = ({ text }: { text: string }) => Boolean(readWritten(text).body);
				const { text } = await askOnce(courseId, again, isGood, { textId: id });
				return finish(text, { sources: original.sources }, { textId: id });
			}
			const before = request.after ? await storySoFar(courseId, request.after) : '';
			// The story goes on by itself, whatever they are learning.
			const topic = before ? null : unit;
			// Without a wish there is nothing to look up.
			const web = learner.searchesWeb && Boolean(request.about);
			const { text, sources } = await askClaude({
				...ask,
				effort: 'medium',
				system: writerPrompt(learner, { ...request, after: before && request.after }, {
					hasUnit: Boolean(topic),
					hasWish: Boolean(request.about),
					web,
					hasCues,
					known
				}),
				prompt: [
					`[About the learner]\n${await describeLearner(learner)}`,
					known?.text,
					topic && `[The unit they are on]\n${describeUnit(topic, learner.learning.code)}`,
					before
						? `[The story so far]\n${before}`
						: `[What they want to read]\n${request.about || 'Nothing in particular.'}`
				]
					.filter(Boolean)
					.join('\n\n'),
				web,
				onSearch: () => report({ title: '', body: '', isSearching: true }),
				onText: (text) => onText(request.kind ? text : takeKind(text).text)
			});
			const chosen = request.kind ? { kind: request.kind, text } : takeKind(text);
			await finish(chosen.text, { sources });
			if (!request.kind && chosen.kind)
				await db.update(texts).set({ request: { ...request, kind: chosen.kind } }).where(eq(texts.id, id));
		},
		explain
	);

type Wish = Extract<TextRequest, { about: string }>;
/** What was asked for, also where the text was made easier since. Null for what they have brought. */
export async function wishBehind({ courseId, request }: Pick<Text, 'courseId' | 'request'>): Promise<Wish | null> {
	if (!request) return null;
	if ('about' in request) return request;
	const original = await findText(courseId, request.easier);
	const wish = original && (await wishBehind(original));
	return wish ? { ...wish, ease: 'easier' } : null;
}

const PARTS = 4;
/** The last parts of a story. Empty if they have been deleted. */
async function storySoFar(courseId: string, last: string) {
	const parts: string[] = [];
	for (let id: string | undefined = last; id && parts.length < PARTS; ) {
		const text = await findText(courseId, id);
		const wish = text && (await wishBehind(text));
		if (wish?.kind !== 'story') break;
		parts.unshift(`# ${text?.title}\n\n${await getBody(id)}`);
		id = wish.after;
	}
	return parts.join('\n\n');
}

/** What the learner has brought is to fit them; what was written for them was too hard. */
const easierLevel = ({ level }: Learner, { request }: Text) => (request ? EASIER[level] : level);

/** Copying ten pages takes a while. */
const LONG = 8 * 60_000;

/** Copies the text out of photos or a PDF. Without Claude, `fallback` has to do. */
export const startCopying = (id: string, courseId: string, files: ClaudeFile[], fallback = '') =>
	startWork<TextSoFar>(
		{ kind: 'copy', id, courseId, size: files.length },
		async (report) => {
			const learner = await learnerOfCourse(courseId);
			try {
				const request: ClaudeRequest = {
					user: learner.userId,
					belongsTo: [courseId],
					task: 'copy',
					model: learner.helperModel,
					effort: 'low',
					once: true,
					system: copyPrompt(learner),
					prompt: files.length > 1 ? 'Copy the text from all of these, in this order.' : 'Copy the text.',
					files,
					timeout: LONG,
					onText: reportTo(report)
				};
				const isText = (text: string) =>
					Boolean(text.trim()) && text.replace(/[^\p{L}]/gu, '') !== NOTHING;
				const isGood = ({ text }: { text: string }) => isText(text);
				const { text } = await askOnce(courseId, request, isGood, { textId: id });
				if (!isText(text)) throw new NoTextError();
				await save(id, learner, text);
			} catch (error) {
				if (!fallback) throw error;
				await fillText(id, learner, splitTitle(fallback));
			}
		},
		explain
	);

const helper = ({ userId, courseId, helperModel }: Learner) =>
	({ user: userId, belongsTo: [courseId], model: helperModel, effort: 'low', once: true }) as const;

/** The same page may come again, as when a text is imported twice. */
const pageOf = (learner: Learner, { body }: TextPage): Question => ({
	about: ['page', glossPrompt(learner), learner.helperModel, body],
	courseId: learner.courseId
});

/** Explains the words of a page. Only when they ask for all of them, as it costs as much as six single ones or more. */
export const startGlosses = (learner: Learner, title: string, page: TextPage) =>
	startJob<Gloss[]>(
		glossJob(page.id),
		'gloss',
		async (report) => {
			const { body } = page;
			const question = pageOf(learner, page);
			await inTurn([question], async () => {
				const [same] = await recall<Gloss[]>([question]);
				if (same) return addGlosses(page.id, same, true);
				const { text } = await askClaude({
					...helper(learner),
					task: 'gloss',
					system: glossPrompt(learner),
					prompt: `[Title]\n${title}\n\n[The text]\n${body}`,
					onText: (written) => {
						const finished = written.slice(0, written.lastIndexOf('\n') + 1);
						report(readGlosses(finished, body));
					}
				});
				const glosses = readGlosses(text, body);
				await addGlosses(page.id, glosses, true);
				if (glosses.length) await remember([{ question, answer: glosses, from: page }]);
				await rememberPlaces(learner, page, glosses);
			});
		},
		explainFailure
	);

/** What the word means wherever it stands, or what it was found to mean in this very sentence. */
function questionsAbout(learner: Learner, page: TextPage, word: Passage) {
	const usual = meaningOf(learner, word.text);
	const here = placeOf(learner, page.body, word);
	return { usual, here };
}

/** Explains a word without Claude, if that is possible. */
export async function findMeaning(learner: Learner, page: TextPage, word: Passage): Promise<Gloss | null> {
	const { usual, here } = questionsAbout(learner, page, word);
	const all = await recall([here, usual, pageOf(learner, page)]);
	const [placed, meaning, glosses] = all as [Placed?, Meaning?, Gloss[]?];
	if (glosses && !page.isExplained) {
		await addGlosses(page.id, glosses, true);
		const known = new Glossary(glosses).find(word.start, word.text);
		if (known) return known;
	}
	if (placed) {
		const { offset, ...found } = placed;
		const start = word.start + offset;
		if (page.body.startsWith(found.text, start)) return saveGloss(page, { start, ...found }, word);
	}
	const sure = meaning && sureMeaning(meaning);
	return sure ? saveGloss(page, { ...word, ...sure }, word) : null;
}

/** Explains one word, once for whoever taps it twice. Null if Claude could make nothing of it. */
export function lookUp(learner: Learner, page: TextPage, word: Passage): Promise<Gloss | null> {
	const { usual, here } = questionsAbout(learner, page, word);
	return inTurn([usual, here], async () => {
		const known = await findMeaning(learner, page, word);
		if (known) return known;
		const gloss = await askAbout(learner, page, word);
		if (!gloss) return null;
		const { isUsual: _, start, ...found } = gloss;
		const placed: Placed = { ...found, offset: start - word.start };
		await remember([{ question: here, answer: placed, from: page }]);
		await learnMeaning(learner, page, word.text, gloss);
		return saveGloss(page, { start, ...found }, word);
	});
}

async function saveGloss(page: TextPage, found: Gloss, { text }: Passage) {
	const gloss = /\s/.test(text) && found.text === text ? { ...found, asMarked: true } : found;
	await addGlosses(page.id, [gloss]);
	return gloss;
}

async function askAbout(learner: Learner, page: TextPage, word: Passage) {
	const [before, after] = around(page.body, word);
	const { text } = await askClaude({
		...helper(learner),
		task: 'look-up',
		thinks: false,
		system: lookUpPrompt(learner, /\s/.test(word.text)),
		prompt: `[The text around it, with the word between >> and <<]\n${before}>>${word.text}<<${after}\n\n[The word]\n${word.text}`
	});
	return readGloss(text, page.body, word);
}

const PASSAGE = (body: string, start: number, quote: string) =>
	`[The page]\n${body.slice(0, start)}>>${quote}<<${body.slice(start + quote.length)}\n\n[The passage, between >> and << on the page]\n${quote}`;

/** Answers something that was asked about a passage. */
export const startNote = (learner: Learner, textId: string, page: TextPage, id: string) =>
	startJob<NoteSoFar>(
		noteJob(textId),
		'note',
		async (report) => {
			report({ id, text: '' });
			const all = await listNotes(page.id);
			const note = all.find((one) => one.id === id);
			if (!note) return;
			const { start, quote, kind, question } = note;
			const earlier = all.filter(
				(one) => one.answer && one.start === start && one.quote === quote && one.id < id
			);
			const web = learner.searchesWeb && kind === 'question';
			const request: ClaudeRequest = {
				user: learner.userId,
				belongsTo: [learner.courseId],
				task: 'note',
				model: learner.teacherModel,
				effort: 'low',
				once: true,
				system: notePrompt(learner, kind, web),
				prompt: [
					PASSAGE(page.body, start, quote),
					...earlier.map(({ answer }) => `[You have already told them; do not repeat it]\n${answer}`),
					question && `[The question]\n${question}`
				]
					.filter(Boolean)
					.join('\n\n'),
				web,
				onSearch: () => report({ id, text: '', isSearching: true }),
				onText: (text) => report({ id, text })
			};
			const isGood = ({ text }: { text: string }) => Boolean(text.trim());
			const { text, sources } = await askOnce(learner.courseId, request, isGood, { textId });
			if (!text.trim()) throw new ClaudeError('failed', 'The answer was empty');
			await db.update(notes).set({ answer: text.trim(), sources }).where(eq(notes.id, id));
		},
		explainFailure
	);
