import { fail, redirect } from '@sveltejs/kit';
import { currentLearner } from '#lib/server/learner.ts';
import { passwordChangeLimit, TOO_MANY_ATTEMPTS } from '#lib/server/limits.ts';
import { readForm } from '#lib/server/request.ts';
import {
	clearSessionCookie,
	createSession,
	deleteSession,
	setSessionCookie
} from '#lib/server/session.ts';
import { requireUser } from '#lib/server/user.ts';
import {
	changePassword,
	getSettings,
	listLanguages,
	renameUser,
	setInterests,
	setLearningLanguage,
	setLevel,
	setModels,
	setNativeLanguage
} from '#lib/server/users.ts';
import { isLevel } from '#lib/levels.ts';
import {
	field,
	INTERESTS_MAX,
	modelError,
	nameError,
	normalizeName,
	passwordError,
	PASSWORD_MAX
} from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => ({
	settings: await getSettings(requireUser(locals).id),
	languages: await listLanguages()
});

const SAME_LANGUAGE = 'You cannot learn the language you speak.';

/** Saves one of the choices a lesson depends on, and moves on once the last one is made. */
async function choose(userId: string, save: () => Promise<unknown>) {
	const before = await currentLearner(userId);
	await save();
	if (!before && (await currentLearner(userId))) redirect(303, '/teacher');
}

export const actions: Actions = {
	language: async ({ request, locals }) => {
		const { id } = requireUser(locals);
		const code = field(await readForm(request), 'language');
		const { nativeLanguage } = await getSettings(id);
		if (code && code === nativeLanguage) return fail(400, { languageError: SAME_LANGUAGE });
		if (!(await listLanguages()).some((language) => language.taught && language.code === code))
			return fail(400, { languageError: 'Pick a language from the list.' });
		await choose(id, () => setLearningLanguage(id, code));
	},

	level: async ({ request, locals }) => {
		const { id } = requireUser(locals);
		const level = field(await readForm(request), 'level');
		const { learningLanguage } = await getSettings(id);
		if (!learningLanguage) return fail(400, { levelError: 'Pick a language first.' });
		if (!isLevel(level)) return fail(400, { levelError: 'Pick a level from the list.' });
		await choose(id, () => setLevel(id, learningLanguage, level));
	},

	native: async ({ request, locals }) => {
		const { id } = requireUser(locals);
		const code = field(await readForm(request), 'native');
		const { learningLanguage } = await getSettings(id);
		if (code && code === learningLanguage) return fail(400, { nativeError: SAME_LANGUAGE });
		if (!(await listLanguages()).some((language) => language.code === code))
			return fail(400, { nativeError: 'Pick a language from the list.' });
		await choose(id, () => setNativeLanguage(id, code));
	},

	interests: async ({ request, locals }) => {
		const interests = field(await readForm(request), 'interests').replace(/\r\n/g, '\n').trim();
		if ([...interests].length > INTERESTS_MAX)
			return fail(400, { interests, interestsError: `Use at most ${INTERESTS_MAX} characters.` });
		await setInterests(requireUser(locals).id, interests);
		return { interestsSaved: true };
	},

	models: async ({ request, locals }) => {
		const data = await readForm(request);
		const teacher = field(data, 'teacher').trim();
		const helper = field(data, 'helper').trim();
		const teacherError = modelError(teacher);
		const helperError = modelError(helper);
		if (teacherError || helperError)
			return fail(400, { teacher, helper, teacherError, helperError });
		await setModels(requireUser(locals).id, teacher, helper);
		return { modelsSaved: true };
	},

	name: async ({ request, locals }) => {
		const name = normalizeName(field(await readForm(request), 'name'));
		const error = nameError(name);
		if (error) return fail(400, { name, nameError: error });
		await renameUser(requireUser(locals).id, name);
		return { nameSaved: true };
	},

	password: async ({ request, locals, cookies, url }) => {
		const user = requireUser(locals);
		const data = await readForm(request);
		const current = field(data, 'current');
		const next = field(data, 'next');

		const currentError = !current ? 'Enter your current password.' : undefined;
		const nextError = passwordError(next, user.username);
		if (currentError || nextError) return fail(400, { currentError, nextError });

		if (!passwordChangeLimit.hit(user.id)) return fail(429, { currentError: TOO_MANY_ATTEMPTS });
		const changed =
			current.length <= PASSWORD_MAX * 2 && (await changePassword(user.id, current, next));
		if (!changed) return fail(400, { currentError: 'This is not your current password.' });

		const session = await createSession(changed);
		if (!session) redirect(303, '/login');
		setSessionCookie(cookies, url, session.token, session.expiresAt);
		return { passwordSaved: true };
	},

	logout: async ({ locals, cookies, url }) => {
		if (locals.sessionId) await deleteSession(locals.sessionId);
		clearSessionCookie(cookies, url);
		redirect(303, '/');
	}
};
