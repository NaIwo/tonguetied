// Has Claude write texts, copy them out of files and explain what is in them. Like in teacher.ts,
// everything that takes long runs as a job.
import { eq } from 'drizzle-orm';
import { findUnit } from '../../path.ts';
import { Glossary, LENGTHS, type Gloss, type Passage } from '../../reading.ts';
import { askOnce, inTurn, recall, remember, type Question } from '../answers.ts';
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
import { currentJob, hasJustFailed, startJob } from '../jobs.ts';
import { describeLearner, isCurrent, learnerOfCourse, type Learner } from '../learner.ts';
import { claudeLimit } from '../limits.ts';
import { describeUnit } from '../path.ts';
import { courses, notes, type TextRequest } from '../schema.ts';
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
	ideasPrompt,
	lookUpPrompt,
	NOTHING,
	notePrompt,
	writerPrompt
} from './prompts.ts';
import {
	addGlosses,
	fillText,
	findText,
	getBody,
	listNotes,
	type Text,
	type TextPage
} from './store.ts';

/** Writes the text, or copies it from a file. */
export const textJob = (textId: string) => `text:${textId}`;
export const glossJob = (pageId: string) => `gloss:${pageId}`;
export const noteJob = (textId: string) => `note:${textId}`;
export const ideasJob = (courseId: string) => `ideas:${courseId}`;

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

/** In words, as a long one takes longer. */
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
			const hasCues = await takesTones(userId);
			const show = reportTo(report);
			const onText = hasCues ? (text: string) => show(withoutCues(text)) : show;
			if ('easier' in request) {
				const original = await findText(courseId, request.easier);
				if (!original) throw new NoTextError();
				const system = easierPrompt(learner, easierLevel(learner, original), hasCues);
				const prompt = `[The text]\n# ${original.title}\n\n${await getBody(original.id)}`;
				const again = { ...ask, system, prompt, onText, timeout: LONG };
				const isGood = ({ text }: { text: string }) => Boolean(readWritten(text).body);
				const { text } = await askOnce(courseId, again, isGood, { textId: id });
				return save(id, learner, text, { sources: original.sources, hasCues });
			}
			const before = request.after ? await storySoFar(courseId, request.after) : '';
			// The story goes on by itself, whatever they are learning.
			const unit = before ? null : findUnit(unitId ?? null);
			// Without a wish there is nothing to look up.
			const web = learner.searchesWeb && Boolean(request.about);
			const { text, sources } = await askClaude({
				...ask,
				effort: 'medium',
				system: writerPrompt(learner, { ...request, after: before && request.after }, {
					hasUnit: Boolean(unit),
					hasWish: Boolean(request.about),
					web,
					hasCues
				}),
				prompt: [
					`[About the learner]\n${await describeLearner(learner)}`,
					unit && `[The unit they are on]\n${describeUnit(unit, learner.learning.code)}`,
					before
						? `[The story so far]\n${before}`
						: `[What they want to read]\n${request.about || 'Nothing in particular.'}`
				]
					.filter(Boolean)
					.join('\n\n'),
				web,
				onSearch: () => report({ title: '', body: '', isSearching: true }),
				onText
			});
			await save(id, learner, text, { sources, hasCues });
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

const IDEAS_SCHEMA = {
	type: 'object',
	// Choosing from many takes the place of thinking.
	properties: {
		candidates: { type: 'array', items: { type: 'string' } },
		ideas: { type: 'array', items: { type: 'string' } }
	},
	required: ['candidates', 'ideas'],
	additionalProperties: false
};
const IDEAS = 5;
const IDEA_MAX = 100;

export async function getIdeas(courseId: string) {
	const [course] = await db
		.select({ ideas: courses.textIdeas })
		.from(courses)
		.where(eq(courses.id, courseId));
	return course?.ideas ?? null;
}

const setIdeas = (courseId: string, ideas: string[]) =>
	db
		.update(courses)
		.set({ textIdeas: ideas.length ? ideas : null })
		.where(eq(courses.id, courseId));

export async function dropIdea(courseId: string, idea: string) {
	const ideas = await getIdeas(courseId);
	if (ideas?.includes(idea)) await setIdeas(courseId, ideas.filter((one) => one !== idea));
}

/** Has other ideas thought of. Until then the old ones stay. False if they have asked for too much. */
export async function renewIdeas(learner: Learner) {
	if (currentJob(ideasJob(learner.courseId))) return true;
	if (!claudeLimit.hit(learner.userId)) return false;
	startIdeas(learner, (await getIdeas(learner.courseId)) ?? []);
	return true;
}

/** Prepares ideas for texts, unless there are some. */
export async function ensureIdeas(learner: Learner) {
	const { courseId, userId } = learner;
	const key = ideasJob(courseId);
	if (currentJob(key) || hasJustFailed(key) || (await getIdeas(courseId))) return;
	if (claudeLimit.hit(userId)) startIdeas(learner);
}

function startIdeas(learner: Learner, old: string[] = []) {
	const { courseId } = learner;
	startJob(
		ideasJob(courseId),
		'ideas',
		async () => {
			const { data } = await askClaude({
				...helper(learner),
				// They are few and short, and the better model has far better ones.
				model: learner.teacherModel,
				thinks: false,
				task: 'text-ideas',
				system: ideasPrompt(learner),
				prompt: [
					await describeLearner(learner),
					old.length && `[Titles they did not want; nothing like them]\n${old.join('\n')}`
				]
					.filter(Boolean)
					.join('\n\n'),
				schema: IDEAS_SCHEMA
			});
			const ideas = (data as { ideas: string[] }).ideas
				.map((idea) => idea.replace(/\s+/g, ' ').trim())
				.filter((idea) => idea && idea.length <= IDEA_MAX);
			// As a failure, or the open page would ask again at once, over and over.
			if (!ideas.length) throw new ClaudeError('failed', 'There were no ideas');
			// If not, the next visit asks again.
			if (await isCurrent(learner)) await setIdeas(courseId, [...new Set(ideas)].slice(0, IDEAS));
		},
		explainFailure
	);
}
