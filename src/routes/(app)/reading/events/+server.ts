import { error } from '@sveltejs/kit';
import { isSection } from '#lib/reading.ts';
import { followJob } from '#lib/server/jobs.ts';
import { ideasJob } from '#lib/server/reading/ideas.ts';
import { requireLearner } from '#lib/server/user.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, url }) => {
	const { courseId } = await requireLearner(locals);
	const kind = url.searchParams.get('of') ?? '';
	if (!isSection(kind)) error(404);
	return followJob(ideasJob(courseId, kind));
};
