import { redirect } from '@sveltejs/kit';
import { getConnection } from '#lib/server/claude-login.ts';
import { clearSessionCookie, deleteSession } from '#lib/server/session.ts';
import { requireLearner } from '#lib/server/user.ts';
import { getPracticeSettings, getSettings } from '#lib/server/users.ts';
import { getLimits } from '#lib/server/words/reviews.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { userId, native, learning } = await requireLearner(locals);
	return {
		settings: await getSettings(userId),
		native: native.name,
		learning: learning.name,
		answerMode: (await getPracticeSettings(userId)).answerMode,
		design: (await getLimits(userId)).cardDesign,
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
