import { redirect } from '@sveltejs/kit';
import { LENGTHS } from '#lib/reading.ts';
import { getConnection } from '#lib/server/claude-login.ts';
import { usualText } from '#lib/server/reading/usual.ts';
import { clearSessionCookie, deleteSession } from '#lib/server/session.ts';
import { requireLearner } from '#lib/server/user.ts';
import { getSettings } from '#lib/server/users.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, cookies }) => {
	const { userId, courseId, native, learning } = await requireLearner(locals);
	return {
		settings: await getSettings(userId),
		native: native.name,
		learning: learning.name,
		/** In minutes. */
		textLength: LENGTHS[(await usualText(cookies, courseId)).length],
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
