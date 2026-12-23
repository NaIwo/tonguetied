import { fail, redirect } from '@sveltejs/kit';
import { getConnection } from '#lib/server/claude-login.ts';
import { clockFor } from '#lib/server/day.ts';
import { currentJob, lastFailure } from '#lib/server/jobs.ts';
import { explainedIn } from '#lib/server/learner.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { listTexts } from '#lib/server/reading/store.ts';
import { readMessage } from '#lib/server/request.ts';
import { createLesson, getOpening, listLessons } from '#lib/server/teacher/lessons.ts';
import {
	ensureOpening,
	openingJob,
	sendMessage,
	startOpening
} from '#lib/server/teacher/teacher.ts';
import { requireLearner } from '#lib/server/user.ts';
import { getLimits, getQueue } from '#lib/server/words/reviews.ts';
import { listWords } from '#lib/server/words/store.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, cookies }) => {
	const learner = await requireLearner(locals);
	const { courseId, userId } = learner;
	const key = openingJob(courseId);
	const { state } = await getConnection();
	if (state === 'connected') await ensureOpening(learner);
	const job = currentJob(key);
	const [opening, lessons, texts, words, queue] = await Promise.all([
		getOpening(courseId),
		listLessons(courseId),
		listTexts(courseId),
		listWords(courseId),
		getLimits(userId).then((limits) => getQueue(courseId, limits, clockFor(cookies)))
	]);
	const { left } = queue;
	return {
		learning: learner.learning,
		level: learner.level,
		explainedIn: explainedIn(learner).code,
		character: learner.teacherStyle,
		isConnected: state !== 'signed-out',
		job,
		opening: job ? null : opening,
		failure: lastFailure(key),
		/** The latest of each, to go on with. */
		lesson: lessons[0] ?? null,
		text: texts.find(({ title }) => title) ?? null,
		words: words.length,
		toReview: left.new + left.learning + left.review
	};
};

export const actions: Actions = {
	start: async ({ request, locals }) => {
		const { userId, courseId } = await requireLearner(locals);
		const { text, failure } = await readMessage(request, userId);
		if (failure) return failure;
		const { id } = await createLesson(courseId);
		await sendMessage(id, text);
		redirect(303, `/lessons/${id}`);
	},

	retry: async ({ locals }) => {
		const { userId, courseId } = await requireLearner(locals);
		if (!claudeLimit.hit(userId)) return fail(429, { text: '', error: TOO_MANY_REQUESTS });
		startOpening(courseId);
	}
};
