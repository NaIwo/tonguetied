import { followJob } from '#lib/server/jobs.ts';
import { ideasJob } from '#lib/server/reading/writer.ts';
import { requireLearner } from '#lib/server/user.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) =>
	followJob(ideasJob((await requireLearner(locals)).courseId));
