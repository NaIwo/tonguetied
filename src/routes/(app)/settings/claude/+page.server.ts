import { error, fail, redirect } from '@sveltejs/kit';
import {
	cancelLogin,
	finishLogin,
	getAttempt,
	getConnection,
	startLogin
} from '#lib/server/claude-login.ts';
import { forgetFailures } from '#lib/server/jobs.ts';
import { setSearchesWeb } from '#lib/server/learner.ts';
import { readForm } from '#lib/server/request.ts';
import { requireUser } from '#lib/server/user.ts';
import { getOwner, getSettings, setModels } from '#lib/server/users.ts';
import { field, modelError } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { id } = requireUser(locals);
	const [connection, owner, settings] = await Promise.all([
		getConnection(),
		getOwner(),
		getSettings(id)
	]);
	const isOwner = owner?.id === id;
	return {
		connection,
		isOwner,
		owner: owner?.name ?? '',
		attempt: isOwner ? getAttempt() : null,
		settings
	};
};

/** Everybody uses the same Claude account, so only the person who set up the app can change it. */
async function requireOwner(locals: App.Locals) {
	if ((await getOwner())?.id !== requireUser(locals).id) error(403, 'Only the owner can do this.');
}

const CODE_MAX = 2000;

export const actions: Actions = {
	connect: async ({ locals }) => {
		await requireOwner(locals);
		if (!(await startLogin())) return fail(502, { problem: 'Claude Code did not start. Try again.' });
	},

	code: async ({ request, locals }) => {
		await requireOwner(locals);
		const data = await readForm(request);
		const code = field(data, 'code').replace(/\s+/g, '');
		if (!code || code.length > CODE_MAX) return fail(400, { codeError: 'Paste the code.' });
		const problem = await finishLogin(field(data, 'attempt'), code);
		if (problem) return fail(400, getAttempt() ? { codeError: problem } : { problem });
		// The teacher and the rest can go on.
		forgetFailures();
		redirect(303, '/today');
	},

	cancel: async ({ locals }) => {
		await requireOwner(locals);
		cancelLogin();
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
		return { saved: true };
	},

	web: async ({ request, locals }) => {
		await setSearchesWeb(requireUser(locals).id, (await readForm(request)).has('web'));
		return { webSaved: true };
	}
};
