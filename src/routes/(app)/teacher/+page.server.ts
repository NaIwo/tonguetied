import { fail, redirect } from '@sveltejs/kit';
import { currentJob, lastFailure } from '#lib/server/jobs.ts';
import { currentLearner, type Learner } from '#lib/server/learner.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { readForm } from '#lib/server/request.ts';
import { createLesson, getOpening } from '#lib/server/teacher/lessons.ts';
import {
	ensureOpening,
	openingJob,
	sendMessage,
	startOpening
} from '#lib/server/teacher/teacher.ts';
import { lessonLanguage } from '#lib/server/teacher/prompts.ts';
import { requireUser } from '#lib/server/user.ts';
import { field, MESSAGE_MAX, textError } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

async function requireLearner(locals: App.Locals): Promise<Learner> {
	const learner = await currentLearner(requireUser(locals).id);
	if (!learner) redirect(303, '/settings');
	return learner;
}

export const load: PageServerLoad = async ({ locals }) => {
	const learner = await requireLearner(locals);
	const key = openingJob(learner.courseId);
	await ensureOpening(learner.courseId);
	const job = currentJob(key);
	return {
		learning: learner.learning,
		level: learner.level,
		lessonLanguage: lessonLanguage(learner).code,
		job,
		opening: job ? null : await getOpening(learner.courseId),
		failure: lastFailure(key)
	};
};

export const actions: Actions = {
	start: async ({ request, locals }) => {
		const { userId, courseId } = await requireLearner(locals);
		const text = field(await readForm(request), 'text').replace(/\r\n/g, '\n').trim();
		const error = textError(text, MESSAGE_MAX, 'a message');
		if (error) return fail(400, { text, error });
		if (!claudeLimit.hit(userId)) return fail(429, { text, error: TOO_MANY_REQUESTS });
		const { id } = await createLesson(courseId);
		await sendMessage(id, text);
		redirect(303, `/teacher/${id}`);
	},

	retry: async ({ locals }) => {
		const { userId, courseId } = await requireLearner(locals);
		if (!claudeLimit.hit(userId)) return fail(429, { text: '', error: TOO_MANY_REQUESTS });
		startOpening(courseId);
	}
};
