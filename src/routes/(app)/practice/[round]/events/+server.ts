import { error } from '@sveltejs/kit';
import { followJob } from '#lib/server/jobs.ts';
import { findRound, roundJob } from '#lib/server/practice/rounds.ts';
import { requireLearner } from '#lib/server/user.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params }) => {
	const { courseId } = await requireLearner(locals);
	const round = await findRound(courseId, params.round);
	if (!round) error(404);
	return followJob(roundJob(round.id));
};
