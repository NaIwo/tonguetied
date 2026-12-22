import { fail, redirect } from '@sveltejs/kit';
import { currentJob, lastFailure } from '#lib/server/jobs.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { readMessage } from '#lib/server/request.ts';
import { createLesson, getOpening } from '#lib/server/teacher/lessons.ts';
import {
	ensureOpening,
	openingJob,
	sendMessage,
	startOpening
} from '#lib/server/teacher/teacher.ts';
import { requireLearner } from '#lib/server/user.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const learner = await requireLearner(locals);
	const key = openingJob(learner.courseId);
	await ensureOpening(learner);
	const job = currentJob(key);
	return {
		learning: learner.learning,
		level: learner.level,
		character: learner.teacherStyle,
		job,
		opening: job ? null : await getOpening(learner.courseId),
		failure: lastFailure(key)
	};
};

export const actions: Actions = {
	start: async ({ request, locals }) => {
		const { userId, courseId } = await requireLearner(locals);
		const { text, failure } = await readMessage(request, userId);
		if (failure) return failure;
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
