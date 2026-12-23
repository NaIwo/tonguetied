import { fail, redirect } from '@sveltejs/kit';
import { passwordChangeLimit, TOO_MANY_ATTEMPTS } from '#lib/server/limits.ts';
import { readForm } from '#lib/server/request.ts';
import { createSession, setSessionCookie } from '#lib/server/session.ts';
import { requireUser } from '#lib/server/user.ts';
import { changePassword } from '#lib/server/users.ts';
import { field, passwordError, PASSWORD_MAX } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => ({ username: requireUser(locals).username });

export const actions: Actions = {
	default: async ({ request, locals, cookies, url }) => {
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
		return { saved: true };
	}
};
