import { canJudge } from '#lib/server/ear/judge.ts';
import { currentLearner, explainedIn } from '#lib/server/learner.ts';
import { requireUser } from '#lib/server/user.ts';
import { getListeningSpeed } from '#lib/server/users.ts';
import { getVoice } from '#lib/server/voice/voice.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, depends }) => {
	depends('app:voice');
	const { id } = requireUser(locals);
	const learner = await currentLearner(id);
	const [speed, voice] = await Promise.all([
		getListeningSpeed(id),
		getVoice(id, learner?.learning.code)
	]);
	return {
		/** Whether somebody listens to how they say something. Without, nothing mentions it. */
		listens: learner !== null && (await canJudge(id, learner.learning.code)),
		/** The language explanations are in. */
		explained: learner && explainedIn(learner).code,
		/** Until there is something to learn, there is nowhere to go. */
		hasCourse: Boolean(learner),
		voice: { speed, ...voice }
	};
};
