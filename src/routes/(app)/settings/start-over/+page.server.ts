import { listBelongings } from '#lib/server/belongings.ts';
import { requireLearner } from '#lib/server/user.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const learner = await requireLearner(locals);
	return { name: learner.learning.name, isAtStart: !(await listBelongings(learner)).path.length };
};
