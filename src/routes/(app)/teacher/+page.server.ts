import { fail, redirect } from '@sveltejs/kit';
import { currentJob, lastFailure } from '#lib/server/jobs.ts';
import { currentLearner, type Learner } from '#lib/server/learner.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { readForm } from '#lib/server/request.ts';
import { createLesson, listLessons } from '#lib/server/teacher/lessons.ts';
import { refreshTopics, startReply, startTopics, topicsJob } from '#lib/server/teacher/teacher.ts';
import { requireUser } from '#lib/server/user.ts';
import { field, textError, TOPIC_MAX } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

async function requireLearner(locals: App.Locals): Promise<Learner> {
	const learner = await currentLearner(requireUser(locals).id);
	if (!learner) redirect(303, '/settings');
	return learner;
}

export const load: PageServerLoad = async ({ locals }) => {
	const learner = await requireLearner(locals);
	await refreshTopics(learner);
	return {
		learning: learner.learning,
		native: learner.native.code,
		level: learner.level,
		topics: learner.topics,
		job: currentJob(topicsJob(learner.courseId)),
		failure: lastFailure(topicsJob(learner.courseId)),
		lessons: await listLessons(learner.courseId)
	};
};

async function start(userId: string, courseId: string, topic: string | null) {
	if (!claudeLimit.hit(userId)) return fail(429, { topic, error: TOO_MANY_REQUESTS });
	const { id } = await createLesson(courseId, topic);
	startReply(id);
	redirect(303, `/teacher/${id}`);
}

export const actions: Actions = {
	start: async ({ request, locals }) => {
		const { userId, courseId } = await requireLearner(locals);
		const topic = field(await readForm(request), 'topic').replace(/\s+/g, ' ').trim();
		const error = textError(topic, TOPIC_MAX, 'a topic');
		if (error) return fail(400, { topic, error });
		return start(userId, courseId, topic);
	},

	surprise: async ({ locals }) => {
		const { userId, courseId } = await requireLearner(locals);
		return start(userId, courseId, null);
	},

	topics: async ({ locals }) => {
		const { userId, courseId } = await requireLearner(locals);
		if (!claudeLimit.hit(userId)) return fail(429, { topic: '', error: TOO_MANY_REQUESTS });
		startTopics(courseId);
	}
};
