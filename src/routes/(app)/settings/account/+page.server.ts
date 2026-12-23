import { error, fail, redirect } from '@sveltejs/kit';
import { canSignOut } from '#lib/server/claude-login.ts';
import { canDeleteAccount, deleteAccount, isOnlyAccount } from '#lib/server/delete.ts';
import { passwordChangeLimit, TOO_MANY_ATTEMPTS } from '#lib/server/limits.ts';
import { readForm } from '#lib/server/request.ts';
import { clearSessionCookie } from '#lib/server/session.ts';
import { requireUser } from '#lib/server/user.ts';
import { field, PASSWORD_MAX } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { id, username } = requireUser(locals);
	return {
		username,
		canDelete: await canDeleteAccount(id),
		signsOut: canSignOut() && (await isOnlyAccount(id))
	};
};

export const actions: Actions = {
	default: async ({ request, locals, cookies, url }) => {
		const { id } = requireUser(locals);
		const password = field(await readForm(request), 'password');
		if (!(await canDeleteAccount(id))) error(409, 'Others still use this app.');
		if (!password) return fail(400, { problem: 'Enter your password.' });
		if (!passwordChangeLimit.hit(id)) return fail(429, { problem: TOO_MANY_ATTEMPTS });
		if (password.length > PASSWORD_MAX * 2 || !(await deleteAccount(id, password)))
			return fail(400, { problem: 'This is not your password.' });
		clearSessionCookie(cookies, url);
		redirect(303, '/');
	}
};
