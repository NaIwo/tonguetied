import { error } from '@sveltejs/kit';
import { followJob } from '#lib/server/jobs.ts';
import { currentLearner } from '#lib/server/learner.ts';
import { requireUser } from '#lib/server/user.ts';
import { completionJob, proposalJob, topicsJob } from '#lib/server/words/writer.ts';
import type { RequestHandler } from './$types';

const JOBS: Record<string, (courseId: string) => string> = {
	proposal: proposalJob,
	completion: completionJob,
	topics: topicsJob
};

export const GET: RequestHandler = async ({ locals, url }) => {
	const learner = await currentLearner(requireUser(locals).id);
	const of = url.searchParams.get('of') ?? '';
	const job = Object.hasOwn(JOBS, of) ? JOBS[of] : undefined;
	if (!learner || !job) error(404);
	return followJob(job(learner.courseId));
};
