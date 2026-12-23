import { fail, redirect } from '@sveltejs/kit';
import { isLevel } from '#lib/levels.ts';
import { currentLearner, forgetIdeas } from '#lib/server/learner.ts';
import { readForm } from '#lib/server/request.ts';
import { forgetInstructions } from '#lib/server/teacher/lessons.ts';
import { missingChoice, requireUser } from '#lib/server/user.ts';
import {
	getSettings,
	listLanguages,
	setLearningLanguage,
	setLevel,
	setNativeLanguage
} from '#lib/server/users.ts';
import type { Choice } from '#lib/choices.ts';
import { field } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const settings = await getSettings(requireUser(locals).id);
	// There is no level before there is a language.
	if (params.choice === 'level' && !settings.learningLanguage) redirect(303, '/settings/language');
	return { choice: params.choice, settings, languages: await listLanguages() };
};

const SAME_LANGUAGE = 'You cannot learn the language you speak.';

/** Saves the choice, or returns what is wrong with it. */
async function save(userId: string, choice: Choice, value: string) {
	const { nativeLanguage, learningLanguage } = await getSettings(userId);
	if (choice === 'level') {
		if (!learningLanguage) return 'Pick a language first.';
		if (!isLevel(value)) return 'Pick a level from the list.';
		await setLevel(userId, learningLanguage, value);
		return null;
	}
	const other = choice === 'native' ? learningLanguage : nativeLanguage;
	if (value && value === other) return SAME_LANGUAGE;
	const set = choice === 'native' ? setNativeLanguage : setLearningLanguage;
	return (await set(userId, value)) ? null : 'Pick a language from the list.';
}

export const actions: Actions = {
	default: async ({ request, locals, params }) => {
		const { id } = requireUser(locals);
		const before = await currentLearner(id);
		const problem = await save(id, params.choice, field(await readForm(request), 'choice'));
		if (problem) return fail(400, { problem });
		await forgetInstructions(id);
		await forgetIdeas(id);
		const missing = await missingChoice(id);
		redirect(303, missing ? `/settings/${missing}` : before ? '/settings' : '/today');
	}
};
