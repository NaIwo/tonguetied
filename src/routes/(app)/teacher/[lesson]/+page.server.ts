import { error, fail } from '@sveltejs/kit';
import { currentJob, lastFailure } from '#lib/server/jobs.ts';
import { learnerOfCourse } from '#lib/server/learner.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { readForm } from '#lib/server/request.ts';
import { findLesson, listMessages, needsReview } from '#lib/server/teacher/lessons.ts';
import { lessonLanguage } from '#lib/server/teacher/prompts.ts';
import {
	lessonJob,
	sendMessage,
	startReply,
	startReview
} from '#lib/server/teacher/teacher.ts';
import { requireUser } from '#lib/server/user.ts';
import { field, MESSAGE_MAX, textError } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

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
	const messages = await listMessages(lesson.id);
	return {
		lessonId: lesson.id,
		title: lesson.title ?? lesson.topic ?? 'New lesson',
		// Only while it covers the whole conversation.
		summary: needsReview(lesson, messages) ? null : lesson.summary,
		canFinish: needsReview(lesson, messages),
		waitsForReply: messages.at(-1)?.author !== 'teacher',
		messages,
		learning: learner.learning,
		lessonLanguage: lessonLanguage(learner).code,
		job,
		failure: lastFailure(lessonJob(lesson.id))
	};
};

const WAIT = 'Wait for the teacher first.';

export const actions: Actions = {
	send: async ({ request, locals, params }) => {
		const lesson = await requireLesson(locals, params.lesson);
		const text = field(await readForm(request), 'text').replace(/\r\n/g, '\n').trim();
		const problem = textError(text, MESSAGE_MAX, 'a message');
		if (problem) return fail(400, { text, error: problem });
		if (!claudeLimit.hit(requireUser(locals).id))
			return fail(429, { text, error: TOO_MANY_REQUESTS });
		if (!(await sendMessage(lesson.id, text))) return fail(409, { text, error: WAIT });
	},

	retry: async ({ locals, params }) => {
		const lesson = await requireLesson(locals, params.lesson);
		if (!claudeLimit.hit(requireUser(locals).id))
			return fail(429, { text: '', error: TOO_MANY_REQUESTS });
		if ((await listMessages(lesson.id)).at(-1)?.author !== 'teacher') startReply(lesson.id);
	},

	finish: async ({ locals, params }) => {
		const lesson = await requireLesson(locals, params.lesson);
		if (!claudeLimit.hit(requireUser(locals).id))
			return fail(429, { text: '', error: TOO_MANY_REQUESTS });
		if (!startReview(lesson.id, lesson.courseId)) return fail(409, { text: '', error: WAIT });
	}
};
