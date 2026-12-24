import { fail, redirect } from '@sveltejs/kit';
import { isLevel } from '#lib/levels.ts';
import { changeSettings, currentLearner } from '#lib/server/learner.ts';
import { getConnection } from '#lib/server/claude-login.ts';
import { askForGuide } from '#lib/server/learn/writer.ts';
import { unitFor } from '#lib/server/path.ts';
import { readForm } from '#lib/server/request.ts';
import { beginLesson } from '#lib/server/teacher/teacher.ts';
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
		const choice = field(await readForm(request), 'choice');
		const problem = await changeSettings(id, () => save(id, params.choice, choice));
		if (problem) return fail(400, { problem });
		const missing = await missingChoice(id);
		if (missing) redirect(303, `/settings/${missing}`);
		if (before) redirect(303, '/settings');
		// Nothing is left to ask, so the first lesson begins, if there is a teacher.
		const learner = await currentLearner(id);
		if (!learner || (await getConnection()).state !== 'connected') redirect(303, '/today');
		const unit = await unitFor(learner);
		if (!unit) redirect(303, `/lessons/${await beginLesson(learner, null)}`);
		// They know nothing yet, so they are shown something before anybody talks with them.
		await askForGuide(learner, unit);
		redirect(303, `/learn/${unit.id}`);
	}
};
