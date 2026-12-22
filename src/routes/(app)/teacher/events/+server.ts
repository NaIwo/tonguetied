import { error } from '@sveltejs/kit';
import { followJob } from '#lib/server/jobs.ts';
import { currentLearner } from '#lib/server/learner.ts';
import { openingJob } from '#lib/server/teacher/teacher.ts';
import { requireUser } from '#lib/server/user.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) => {
	const learner = await currentLearner(requireUser(locals).id);
	if (!learner) error(404);
	return followJob(openingJob(learner.courseId));
};
