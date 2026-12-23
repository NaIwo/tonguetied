import { trustWords } from '#lib/server/learner.ts';
import { readForm } from '#lib/server/request.ts';
import { requireLearner } from '#lib/server/user.ts';
import type { RequestHandler } from './$types';

/** "I said it right." */
export const POST: RequestHandler = async ({ request, locals }) => {
	const { courseId } = await requireLearner(locals);
	const words = (await readForm(request)).getAll('word').filter((word) => typeof word === 'string');
	await trustWords(courseId, words);
	return new Response(null, { status: 204 });
};
