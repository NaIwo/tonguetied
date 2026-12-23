import { redirect } from '@sveltejs/kit';
import type { Choice } from '../choices.ts';
import { currentLearner } from './learner.ts';
import { getSettings } from './users.ts';

/** The signed-in user. The hook in hooks.server.ts makes sure there is one in the (app) group. */
export function requireUser(locals: App.Locals) {
	if (!locals.user) throw new Error('This route is outside of the (app) group');
	return locals.user;
}

/** The first thing the user has not chosen yet and that lessons cannot do without. */
export async function missingChoice(userId: string): Promise<Choice | null> {
	const { nativeLanguage, learningLanguage, level } = await getSettings(userId);
	if (!nativeLanguage) return 'native';
	if (!learningLanguage) return 'language';
	return level ? null : 'level';
}

/** Has the user choose what is missing before they go on. */
export async function requireLearner(locals: App.Locals) {
	const { id } = requireUser(locals);
	const learner = await currentLearner(id);
	if (!learner) redirect(303, `/settings/${(await missingChoice(id)) ?? 'native'}`);
	return learner;
}
