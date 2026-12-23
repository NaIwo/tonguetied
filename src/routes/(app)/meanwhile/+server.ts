import { json } from '@sveltejs/kit';
import { explainedIn } from '#lib/server/learner.ts';
import { takeNote } from '#lib/server/meanwhile.ts';
import { requireLearner } from '#lib/server/user.ts';
import type { RequestHandler } from './$types';

/** Something to read while they wait, or null. A post, as none is shown twice. */
export const POST: RequestHandler = async ({ locals }) => {
	const learner = await requireLearner(locals);
	const text = await takeNote(learner);
	return json(text && { text, lang: explainedIn(learner).code, learning: learner.learning.code });
};
