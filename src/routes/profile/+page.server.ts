import { fail, redirect } from '@sveltejs/kit';
import { passwordChangeLimit, TOO_MANY_ATTEMPTS } from '#lib/server/limits.ts';
import { readForm } from '#lib/server/request.ts';
import {
	clearSessionCookie,
	createSession,
	deleteSession,
	setSessionCookie
} from '#lib/server/session.ts';
import { changePassword, listLanguages, renameUser, setLearningLanguage } from '#lib/server/users.ts';
import { field, nameError, normalizeName, passwordError, PASSWORD_MAX } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

function requireUser(locals: App.Locals) {
	if (!locals.user) redirect(303, '/login');
	return locals.user;
}

export const load: PageServerLoad = async ({ locals }) => {
	const user = requireUser(locals);
	return {
		user: { username: user.username, name: user.name, learningLanguage: user.learningLanguage },
		languages: await listLanguages()
	};
};

export const actions: Actions = {
	language: async ({ request, locals }) => {
		const user = requireUser(locals);
		const code = field(await readForm(request), 'language');
		if (!(await setLearningLanguage(user.id, code)))
			return fail(400, { languageError: 'We do not know this language. Pick one from the list.' });
		// Without JavaScript the page is rendered in this same request.
		locals.user = { ...user, learningLanguage: code };
	},

	name: async ({ request, locals }) => {
		const user = requireUser(locals);
		const name = normalizeName(field(await readForm(request), 'name'));
		const error = nameError(name);
		if (error) return fail(400, { name, nameError: error });
		await renameUser(user.id, name);
		locals.user = { ...user, name };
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
