import { explainedIn } from '#lib/server/learner.ts';
import { listLessons } from '#lib/server/teacher/lessons.ts';
import { requireLearner } from '#lib/server/user.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const learner = await requireLearner(locals);
	return {
		lessons: await listLessons(learner.courseId),
		explainedIn: explainedIn(learner).code
	};
};
