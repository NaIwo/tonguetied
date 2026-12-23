import { currentLearner } from '#lib/server/learner.ts';
import { requireUser } from '#lib/server/user.ts';
import { getListeningSpeed } from '#lib/server/users.ts';
import { isVoiceUp } from '#lib/server/voice/voice.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, depends }) => {
	depends('app:voice');
	const { id } = requireUser(locals);
	const [learner, speed] = await Promise.all([currentLearner(id), getListeningSpeed(id)]);
	return {
		/** Until there is something to learn, there is nowhere to go. */
		hasCourse: Boolean(learner),
		voice: { speed, isUp: isVoiceUp() }
	};
};
