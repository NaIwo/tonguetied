import { error } from '@sveltejs/kit';
import { followJob } from '#lib/server/jobs.ts';
import { findClip } from '#lib/server/listening/store.ts';
import { clipJob } from '#lib/server/listening/writer.ts';
import { requireLearner } from '#lib/server/user.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params }) => {
	const clip = await findClip((await requireLearner(locals)).courseId, params.clip);
	if (!clip) error(404);
	return followJob(clipJob(clip.id));
};
