import { error, fail, redirect } from '@sveltejs/kit';
import { IN_WRITING_NAMES } from '#lib/corrections.ts';
import { deleteLesson } from '#lib/server/delete.ts';
import { currentJob, lastFailure } from '#lib/server/jobs.ts';
import { explainedIn, learnerOfCourse } from '#lib/server/learner.ts';
import { examplesIn, phrasesIn, sentenceWith } from '#lib/phrases.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { readForm, readMessage } from '#lib/server/request.ts';
import {
	addAside,
	asideJob,
	listAsides,
	removeAside,
	startAside
} from '#lib/server/teacher/asides.ts';
import {
	findLesson,
	isEnded,
	lastSaid,
	listMessages,
	NAME_MAX,
	renameLesson,
	titleOf
} from '#lib/server/teacher/lessons.ts';
import {
	lessonJob,
	letFinish,
	putRight,
	sendMessage,
	startReply,
	startReview
} from '#lib/server/teacher/teacher.ts';
import { WAIT } from '#lib/server/teacher/talk.ts';
import { requireUser } from '#lib/server/user.ts';
import { getCorrectionSettings } from '#lib/server/users.ts';
import { nextStep } from '#lib/server/ways.ts';
import { findSaved, isId, type NewWord } from '#lib/server/words/store.ts';
import { saveFound } from '#lib/server/words/writer.ts';
import { field, MESSAGE_MAX, textError } from '#lib/validation.ts';
import { TERM_MAX, TEXT_MAX } from '#lib/words.ts';
import type { Actions, PageServerLoad } from './$types';

/** So many messages of theirs. A scene has come to its end by then. */
const LONG = 6;

async function requireLesson(locals: App.Locals, id: string) {
	const lesson = await findLesson(requireUser(locals).id, id);
	if (!lesson) error(404);
	return lesson;
}

export const load: PageServerLoad = async ({ locals, params }) => {
	const lesson = await requireLesson(locals, params.lesson);
	// Before the messages: a job that ends in between would otherwise leave a reply unseen.
	const job = currentJob(lessonJob(lesson.id));
	const learner = await learnerOfCourse(lesson.courseId);
	const asking = currentJob(asideJob(lesson.id));
	const [messages, asides] = await Promise.all([listMessages(lesson.id), listAsides(lesson.id)]);
	const hasEnded = isEnded(lesson, messages);
	const summary = hasEnded ? lesson.summary : null;
	const phrases = new Map(
		messages.map(({ id, author, text }) => [id, author === 'teacher' ? phrasesIn(text) : []])
	);
	const toRemember = summary ? examplesIn(summary).map(({ term }) => term) : [];
	const saved = await findSaved(learner, [...phrases.values(), toRemember].flat());
	return {
		lessonId: lesson.id,
		title: titleOf(lesson),
		summary,
		next: summary ? await nextStep(learner, 'lesson', lesson.unit) : null,
		/** How much of the summary is not in the vocabulary yet. */
		toSave: toRemember.filter((term) => !saved.has(term)).length,
		extras: Object.fromEntries(
			messages.map(({ id }) => [
				id,
				{
					phrases: (phrases.get(id) ?? []).map((term) => ({ term, isSaved: saved.has(term) })),
					asides: asides.filter(({ messageId }) => messageId === id)
				}
			])
		),
		asking,
		askingFailed: lastFailure(asideJob(lesson.id)),
		canFinish: !hasEnded && messages.some(({ author }) => author === 'learner'),
		/** They have said enough for the teacher to come to an end. */
		isLong: messages.filter(({ author }) => author === 'learner').length >= LONG,
		waitsForReply: messages.at(-1)?.author !== 'teacher',
		/** What else they could begin with, as long as they have not. */
		ideas: messages.some(({ author }) => author === 'learner') ? [] : lesson.ideas,
		/** Whether they have talked in it. */
		isSpoken: messages.some(({ takeId }) => takeId),
		messages: messages.map(({ takeId: _, corrections, ...message }) => ({
			...message,
			corrections: corrections.filter(({ isHeld }) => !isHeld)
		})),
		/**
		 * What was wrong, with the summary, as nobody would look for it further up. First what they have not
		 * seen yet: what they wanted to see only now, and what went by while they were talking.
		 */
		wrong: summary
			? messages
					.filter(({ corrections }) => corrections.length)
					.map(({ id, text, corrections, takeId }) => ({
						...{ id, text, corrections },
						isNew: Boolean(takeId) || corrections.some(({ isHeld }) => isHeld)
					}))
					.sort((a, b) => Number(b.isNew) - Number(a.isNew))
			: [],
		/** The message that may have been heard wrongly. */
		lastSaid: lastSaid(lesson, messages)?.id ?? null,
		learning: learner.learning,
		level: learner.level,
		lessonLanguage: explainedIn(learner).code,
		character: learner.teacherStyle,
		corrects: IN_WRITING_NAMES[(await getCorrectionSettings(learner.userId)).correctsInWriting],
		job,
		failure: lastFailure(lessonJob(lesson.id))
	};
};

async function save(courseId: string, words: NewWord[]) {
	return { saved: await saveFound(await learnerOfCourse(courseId), words) };
}

export const actions: Actions = {
	/** With `aloud` in the address, the answer is read out. */
	send: async ({ request, locals, params, url }) => {
		const lesson = await requireLesson(locals, params.lesson);
		const { text, failure } = await readMessage(request, requireUser(locals).id);
		if (failure) return failure;
		const said = url.searchParams.has('aloud') ? ({ isAloud: true } as const) : undefined;
		if (!(await sendMessage(lesson.id, text, said))) return fail(409, { text, error: WAIT });
	},

	/** Changes what was heard to what they have said. */
	putRight: async ({ request, locals, params }) => {
		const lesson = await requireLesson(locals, params.lesson);
		const data = await readForm(request);
		const text = field(data, 'text').replace(/\s+/g, ' ').trim();
		const failed = { heardIn: field(data, 'message'), heard: text };
		const heardError = textError(text, MESSAGE_MAX, 'a message');
		if (heardError) return fail(400, { ...failed, heardError });
		// So that what they have written can still be sent.
		const old = () => fail(409, { text, error: 'Only what you said last can be changed.', isOld: true });
		const last = lastSaid(lesson, await listMessages(lesson.id));
		if (last?.id !== failed.heardIn) return old();
		if (last.text === text) return;
		if (!claudeLimit.hit(requireUser(locals).id))
			return fail(429, { ...failed, heardError: TOO_MANY_REQUESTS });
		const outcome = await putRight(lesson.id, last.id, text);
		if (outcome === 'old') return old();
		if (outcome === 'busy') return fail(409, { ...failed, heardError: WAIT });
	},

	retry: async ({ locals, params, url }) => {
		const lesson = await requireLesson(locals, params.lesson);
		if (!claudeLimit.hit(requireUser(locals).id))
			return fail(429, { text: '', error: TOO_MANY_REQUESTS });
		if ((await listMessages(lesson.id)).at(-1)?.author !== 'teacher')
			startReply(lesson.id, { isAloud: url.searchParams.has('aloud') });
	},

	finish: async ({ locals, params }) => {
		const lesson = await requireLesson(locals, params.lesson);
		if (!claudeLimit.hit(requireUser(locals).id))
			return fail(429, { text: '', error: TOO_MANY_REQUESTS });
		// Whoever talks can end it at any time.
		await letFinish(lesson.id);
		if (!startReview(lesson.id, lesson.courseId)) return fail(409, { text: '', error: WAIT });
	},

	rename: async ({ request, locals, params }) => {
		const lesson = await requireLesson(locals, params.lesson);
		const name = field(await readForm(request), 'name').replace(/\s+/g, ' ').trim();
		const nameError = textError(name, NAME_MAX, 'a name');
		if (nameError) return fail(400, { name, nameError });
		await renameLesson(lesson.id, name);
	},

	delete: async ({ locals, params }) => {
		await deleteLesson((await requireLesson(locals, params.lesson)).id);
		redirect(303, '/lessons');
	},

	/** Saves a word or phrase from a message. */
	save: async ({ request, locals, params }) => {
		const lesson = await requireLesson(locals, params.lesson);
		const data = await readForm(request);
		const term = field(data, 'term').replace(/\s+/g, ' ').trim();
		const saveError = textError(term, TERM_MAX, 'a word');
		if (saveError) return fail(400, { saveError });
		const message = (await listMessages(lesson.id)).find(({ id }) => id === field(data, 'message'));
		const context = sentenceWith(message?.text ?? lesson.summary ?? '', term);
		return save(lesson.courseId, [{ term, context, lessonId: lesson.id }]);
	},

	saveAll: async ({ locals, params }) => {
		const lesson = await requireLesson(locals, params.lesson);
		const words = examplesIn(lesson.summary ?? '').map((one) => ({
			...one,
			context: `${one.term} – ${one.meaning}`,
			lessonId: lesson.id
		}));
		return save(lesson.courseId, words);
	},

	/** Asks something that stays out of the conversation. */
	ask: async ({ request, locals, params }) => {
		const lesson = await requireLesson(locals, params.lesson);
		const data = await readForm(request);
		const messageId = field(data, 'message');
		const question = field(data, 'question').trim();
		const quote = field(data, 'quote').replace(/\s+/g, ' ').trim().slice(0, TEXT_MAX).toWellFormed();
		const askError = textError(question, TEXT_MAX, 'a question');
		const failed = { messageId, question, quote };
		if (askError) return fail(400, { ...failed, askError });
		if (currentJob(asideJob(lesson.id)))
			return fail(409, { ...failed, askError: 'Wait for the last answer first.' });
		if (!claudeLimit.hit(requireUser(locals).id))
			return fail(429, { ...failed, askError: TOO_MANY_REQUESTS });
		const aside = isId(messageId) && (await addAside(lesson.id, failed));
		if (!aside) return fail(400, { ...failed, askError: 'This message is gone.' });
		startAside(lesson.id, aside.id);
	},

	askAgain: async ({ request, locals, params }) => {
		const lesson = await requireLesson(locals, params.lesson);
		const id = field(await readForm(request), 'aside');
		if (!claudeLimit.hit(requireUser(locals).id)) return fail(429, { saveError: TOO_MANY_REQUESTS });
		if ((await listAsides(lesson.id)).some((aside) => aside.id === id && !aside.answer))
			startAside(lesson.id, id);
	},

	removeAside: async ({ request, locals, params }) => {
		const lesson = await requireLesson(locals, params.lesson);
		const id = field(await readForm(request), 'aside');
		if (isId(id)) await removeAside(lesson.id, id);
	}
};
