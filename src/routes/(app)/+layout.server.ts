import { listNews } from '#lib/server/begun.ts';
import { clockFor } from '#lib/server/day.ts';
import { canJudge } from '#lib/server/ear/judge.ts';
import { currentLearner, explainedIn } from '#lib/server/learner.ts';
import { requireUser } from '#lib/server/user.ts';
import { getListeningSpeed } from '#lib/server/users.ts';
import { getVoice } from '#lib/server/voice/voice.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, cookies, depends }) => {
	depends('app:voice', 'app:begun');
	const { id } = requireUser(locals);
	const learner = await currentLearner(id);
	const [speed, voice, news] = await Promise.all([
		getListeningSpeed(id),
		getVoice(id, learner?.learning.code),
		learner ? listNews(learner, clockFor(cookies)) : []
	]);
	return {
		/** Whether somebody listens to how they say something. Without, nothing mentions it. */
		listens: learner !== null && (await canJudge(id, learner.learning.code)),
		/** The language explanations are in. */
		explained: learner && explainedIn(learner).code,
		/** Who is the teacher. */
		character: learner?.teacherStyle ?? 'warm',
		/** What is being made for them, or has come of it since they looked. */
		news,
		/** Until there is something to learn, there is nowhere to go. */
		hasCourse: Boolean(learner),
		voice: { speed, ...voice }
	};
};
