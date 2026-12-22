import { fail, redirect } from '@sveltejs/kit';
import { clientKey, readForm } from '#lib/server/request.ts';
import { signupLimit, TOO_MANY_ATTEMPTS } from '#lib/server/limits.ts';
import { createSession, setSessionCookie } from '#lib/server/session.ts';
import { createUser } from '#lib/server/users.ts';
import { field, normalizeUsername, passwordError, usernameError } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (locals.user) redirect(303, '/profile');
};

export const actions: Actions = {
	default: async ({ request, cookies, url, getClientAddress }) => {
		const data = await readForm(request);
		const username = normalizeUsername(field(data, 'username'));
		const password = field(data, 'password');

		const errors: { username?: string; password?: string } = {
			username: usernameError(username),
			password: passwordError(password, username)
		};
		if (errors.username || errors.password) return fail(400, { username, errors });

		if (!signupLimit.hit(clientKey(getClientAddress())))
			return fail(429, { username, errors: { username: TOO_MANY_ATTEMPTS } });

		const user = await createUser(username, password);
		if (!user)
			return fail(409, { username, errors: { username: 'This username is taken.' } });

		const session = await createSession(user);
		if (session) setSessionCookie(cookies, url, session.token, session.expiresAt);
		redirect(303, '/profile');
	}
};
