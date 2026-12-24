import { redirect } from '@sveltejs/kit';
import { minutesOf } from '#lib/reading.ts';
import { getConnection } from '#lib/server/claude-login.ts';
import { knownSoFar } from '#lib/server/path.ts';
import { usualText } from '#lib/server/reading/usual.ts';
import { clearSessionCookie, deleteSession } from '#lib/server/session.ts';
import { requireLearner } from '#lib/server/user.ts';
import { getSettings } from '#lib/server/users.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, cookies }) => {
	const learner = await requireLearner(locals);
	const { userId, courseId, native, learning, level } = learner;
	const [usual, known] = await Promise.all([usualText(cookies, courseId), knownSoFar(learner)]);
	return {
		settings: await getSettings(userId),
		native: native.name,
		learning: learning.name,
		/** In minutes. */
		textLength: minutesOf(usual.length, level, known?.grown),
		isConnected: (await getConnection()).state === 'connected'
	};
};

export const actions: Actions = {
	logout: async ({ locals, cookies, url }) => {
		if (locals.sessionId) await deleteSession(locals.sessionId);
		clearSessionCookie(cookies, url);
		redirect(303, '/');
	}
};
