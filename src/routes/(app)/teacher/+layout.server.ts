import { currentLearner, explainedIn } from '#lib/server/learner.ts';
import { listLessons } from '#lib/server/teacher/lessons.ts';
import { requireUser } from '#lib/server/user.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	const learner = await currentLearner(requireUser(locals).id);
	return {
		lessons: learner ? await listLessons(learner.courseId) : [],
		lessonLanguage: learner ? explainedIn(learner).code : 'en'
	};
};
