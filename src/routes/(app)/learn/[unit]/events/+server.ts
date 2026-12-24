import { error } from '@sveltejs/kit';
import { followJob } from '#lib/server/jobs.ts';
import { findGuide, guideJob } from '#lib/server/learn/store.ts';
import { requireLearner } from '#lib/server/user.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params }) => {
	const { courseId } = await requireLearner(locals);
	const guide = await findGuide(courseId, params.unit);
	if (!guide) error(404);
	return followJob(guideJob(guide.id));
};
