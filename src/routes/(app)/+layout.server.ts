import { currentLearner } from '#lib/server/learner.ts';
import { requireUser } from '#lib/server/user.ts';
import type { LayoutServerLoad } from './$types';

/** Until there is something to learn, there is nowhere to go. */
export const load: LayoutServerLoad = async ({ locals }) => ({
	hasCourse: Boolean(await currentLearner(requireUser(locals).id))
});
