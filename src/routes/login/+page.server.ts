import { fail, redirect } from '@sveltejs/kit';
import { loginAddressLimit, loginLimit, TOO_MANY_ATTEMPTS } from '#lib/server/limits.ts';
import { clientKey, readForm } from '#lib/server/request.ts';
import { createSession, deleteSession, setSessionCookie } from '#lib/server/session.ts';
import { authenticate } from '#lib/server/users.ts';
import {
	field,
	normalizeUsername,
	PASSWORD_MAX,
	USERNAME_MAX,
	usernameKey
} from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (locals.user) redirect(303, '/profile');
};

export const actions: Actions = {
	default: async ({ request, locals, cookies, url, getClientAddress }) => {
		const data = await readForm(request);
		const username = normalizeUsername(field(data, 'username'));
		const password = field(data, 'password');

		const usernameError = username ? undefined : 'Enter your username.';
		const passwordError = password ? undefined : 'Enter your password.';
		if (usernameError || passwordError)
			return fail(400, { username, usernameError, passwordError });

		const wrong = () =>
			fail(400, { username, passwordError: 'Wrong username or password.' });
		// No account can have these, so skip the expensive check. Lengths are in UTF-16 units.
		if (username.length > USERNAME_MAX * 2 || password.length > PASSWORD_MAX * 2) return wrong();

		const address = clientKey(getClientAddress());
		const key = `${address} ${usernameKey(username)}`;
		if (!loginAddressLimit.hit(address) || !loginLimit.hit(key))
			return fail(429, { username, passwordError: TOO_MANY_ATTEMPTS });

		const user = await authenticate(username, password);
		const session = user && (await createSession(user));
		if (!session) return wrong();
		loginLimit.reset(key);

		if (locals.sessionId) await deleteSession(locals.sessionId);
		setSessionCookie(cookies, url, session.token, session.expiresAt);
		redirect(303, '/profile');
	}
};
