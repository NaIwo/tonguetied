import { getConnection } from '#lib/server/claude-login.ts';
import { ensureNotes } from '#lib/server/meanwhile.ts';
import { ensureOpening } from '#lib/server/teacher/teacher.ts';
import { getToday } from '#lib/server/today.ts';
import { requireLearner } from '#lib/server/user.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, cookies, depends }) => {
	depends('app:begun');
	const learner = await requireLearner(locals);
	// So that the next lesson begins at once.
	if ((await getConnection()).state === 'connected')
		await Promise.all([ensureOpening(learner), ensureNotes(learner)]);
	const { learning, level } = learner;
	return { ...(await getToday(learner, cookies)), learning, level };
};
