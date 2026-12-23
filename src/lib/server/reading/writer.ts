// Has Claude write texts, copy them out of files and explain what is in them. Like in teacher.ts,
// everything that takes long runs as a job.
import { eq } from 'drizzle-orm';
import { findUnit } from '../../path.ts';
import type { Gloss } from '../../reading.ts';
import { askClaude, ClaudeError, explainFailure, type ClaudeFile } from '../claude.ts';
import { db } from '../db.ts';
import { currentJob, hasJustFailed, startJob } from '../jobs.ts';
import { describeLearner, learnerOfCourse, type Learner } from '../learner.ts';
import { claudeLimit } from '../limits.ts';
import { describeUnit, isStillOn, pathFor } from '../path.ts';
import { courses, notes } from '../schema.ts';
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

async function save(textId: string, learner: Learner, written: string, sources: string[] = []) {
	const { title, body } = readWritten(cleanText(written));
	if (!body) throw new ClaudeError('failed', 'The text was empty');
	await fillText(textId, learner, { title, body, sources });
}

const reportTo = (report: (progress: TextSoFar) => void) => (text: string) =>
	report(readWritten(text));

/** Writes a text that has been asked for. */
export const startWriting = ({
	id,
	courseId,
	request,
	unit: unitId
}: Pick<Text, 'id' | 'courseId' | 'request'> & Partial<Pick<Text, 'unit'>>) =>
	startJob<TextSoFar>(
		textJob(id),
		'write',
		async (report) => {
			const learner = await learnerOfCourse(courseId);
			if (!request) return;
			const { userId, teacherModel: model } = learner;
			const ask = { user: userId, task: 'text', model, effort: 'low', once: true } as const;
			const onText = reportTo(report);
			if ('easier' in request) {
				const original = await findText(courseId, request.easier);
				if (!original) throw new NoTextError();
				const system = easierPrompt(learner, easierLevel(learner, original));
				const prompt = `[The text]\n# ${original.title}\n\n${await getBody(original.id)}`;
				const { text } = await askClaude({ ...ask, system, prompt, onText, timeout: LONG });
				return save(id, learner, text, original.sources);
			}
			const unit = findUnit(unitId ?? null);
			// Without a wish there is nothing to look up.
			const web = learner.searchesWeb && Boolean(request.about);
			const { text, sources } = await askClaude({
				...ask,
				effort: 'medium',
				system: writerPrompt(learner, request.length, { hasUnit: Boolean(unit), web }),
				prompt: [
					`[About the learner]\n${await describeLearner(learner)}`,
					unit && `[The unit they are on]\n${describeUnit(unit, learner.learning.code)}`,
					`[What they want to read]\n${request.about || 'Nothing in particular.'}`
				]
					.filter(Boolean)
					.join('\n\n'),
				web,
				onSearch: () => report({ title: '', body: '', isSearching: true }),
				onText
			});
			await save(id, learner, text, sources);
		},
		explain
	);

/** What the learner has brought is to fit them; what was written for them was too hard. */
const easierLevel = ({ level }: Learner, { request }: Text) => (request ? EASIER[level] : level);

/** Copying ten pages takes a while. */
const LONG = 8 * 60_000;

/** Copies the text out of photos or a PDF. Without Claude, `fallback` has to do. */
export const startCopying = (id: string, courseId: string, files: ClaudeFile[], fallback = '') =>
	startJob<TextSoFar>(
		textJob(id),
		'copy',
		async (report) => {
			const learner = await learnerOfCourse(courseId);
			try {
				const { text } = await askClaude({
					user: learner.userId,
					task: 'copy',
					model: learner.helperModel,
					effort: 'low',
					once: true,
					system: copyPrompt(learner),
					prompt: files.length > 1 ? 'Copy the text from all of these, in this order.' : 'Copy the text.',
					files,
					timeout: LONG,
					onText: reportTo(report)
				});
				if (text.replace(/[^\p{L}]/gu, '') === NOTHING) throw new NoTextError();
				await save(id, learner, text);
			} catch (error) {
				if (!fallback) throw error;
				await fillText(id, learner, splitTitle(fallback));
			}
		},
		explain
	);

const helper = ({ userId, helperModel }: Learner) =>
	({ user: userId, model: helperModel, effort: 'low', once: true }) as const;

/** Explains the words of a page. */
export const startGlosses = (learner: Learner, title: string, page: TextPage) =>
	startJob<Gloss[]>(
		glossJob(page.id),
		'gloss',
		async (report) => {
			const { text } = await askClaude({
				...helper(learner),
				task: 'gloss',
				system: glossPrompt(learner),
				prompt: `[Title]\n${title}\n\n[The text]\n${page.body}`,
				onText: (written) => {
					const finished = written.slice(0, written.lastIndexOf('\n') + 1);
					report(readGlosses(finished, page.body));
				}
			});
			await addGlosses(page.id, readGlosses(text, page.body), true);
		},
		explainFailure
	);

/**
 * Called when somebody taps a word: they will tap others, and then these are there already. Not
 * before, as it costs as much as six single words or more.
 */
export function ensureGlosses(learner: Learner, title: string, page: TextPage) {
	const key = glossJob(page.id);
	if (page.isExplained || currentJob(key) || hasJustFailed(key)) return;
	if (claudeLimit.hit(learner.userId)) startGlosses(learner, title, page);
}

const AROUND = 300;
type Found = { start: number; text: string };
const lookingUp = new Map<string, Promise<Gloss | null>>();

/** Explains one word, once for whoever taps it twice. Null if Claude could make nothing of it. */
export function lookUp(learner: Learner, page: TextPage, word: Found) {
	const key = `${page.id} ${word.start} ${word.text}`;
	const already = lookingUp.get(key);
	if (already) return already;
	const started = askAbout(learner, page, word).finally(() => lookingUp.delete(key));
	lookingUp.set(key, started);
	return started;
}

async function askAbout(learner: Learner, page: TextPage, word: Found) {
	const end = word.start + word.text.length;
	const before = page.body.slice(Math.max(0, word.start - AROUND), word.start).toWellFormed();
	const after = page.body.slice(end, end + AROUND).toWellFormed();
	const { text } = await askClaude({
		...helper(learner),
		task: 'look-up',
		thinks: false,
		system: lookUpPrompt(learner),
		prompt: `[The text around it, with the word between >> and <<]\n${before}>>${word.text}<<${after}\n\n[The word]\n${word.text}`
	});
	const gloss = readGloss(text, page.body, word);
	if (gloss) await addGlosses(page.id, [gloss]);
	return gloss;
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
			const { text, sources } = await askClaude({
				user: learner.userId,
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
			});
			if (!text.trim()) throw new ClaudeError('failed', 'The answer was empty');
			await db.update(notes).set({ answer: text.trim(), sources }).where(eq(notes.id, id));
		},
		explainFailure
	);

const IDEAS_SCHEMA = {
	type: 'object',
	properties: { ideas: { type: 'array', items: { type: 'string' } } },
	required: ['ideas'],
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

/** Prepares ideas for texts, unless there are some. */
export async function ensureIdeas(learner: Learner) {
	const { courseId, userId } = learner;
	const key = ideasJob(courseId);
	if (currentJob(key) || hasJustFailed(key) || (await getIdeas(courseId))) return;
	if (!claudeLimit.hit(userId)) return;
	startJob(
		key,
		'ideas',
		async () => {
			const { unit, guidance, text: path } = await pathFor(learner);
			const { data } = await askClaude({
				...helper(learner),
				// They are few and short, and the better model has far better ones.
				model: learner.teacherModel,
				task: 'text-ideas',
				system: ideasPrompt(learner, guidance),
				prompt: [await describeLearner(learner), path].filter(Boolean).join('\n\n'),
				schema: IDEAS_SCHEMA
			});
			const ideas = (data as { ideas: string[] }).ideas
				.map((idea) => idea.replace(/\s+/g, ' ').trim())
				.filter((idea) => idea && idea.length <= IDEA_MAX);
			// As a failure, or the open page would ask again at once, over and over.
			if (!ideas.length) throw new ClaudeError('failed', 'There were no ideas');
			// If not, the page asks again.
			if (await isStillOn(learner, unit)) await setIdeas(courseId, [...new Set(ideas)].slice(0, IDEAS));
		},
		explainFailure
	);
}
