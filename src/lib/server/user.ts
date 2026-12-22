import { redirect } from '@sveltejs/kit';
import { currentLearner } from './learner.ts';

/** The signed-in user. The hook in hooks.server.ts makes sure there is one in the (app) group. */
export function requireUser(locals: App.Locals) {
	if (!locals.user) throw new Error('This route is outside of the (app) group');
	return locals.user;
}

/** Sends the user to the settings if they have not filled them in yet. */
export async function requireLearner(locals: App.Locals) {
	const learner = await currentLearner(requireUser(locals).id);
	if (!learner) redirect(303, '/settings');
	return learner;
}
