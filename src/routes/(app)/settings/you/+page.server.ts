import { fail } from '@sveltejs/kit';
import { forgetIdeas } from '#lib/server/learner.ts';
import { readForm } from '#lib/server/request.ts';
import { forgetInstructions } from '#lib/server/teacher/lessons.ts';
import { requireUser } from '#lib/server/user.ts';
import { getSettings, renameUser, setInterests } from '#lib/server/users.ts';
import { field, INTERESTS_MAX, nameError, normalizeName } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => ({
	settings: await getSettings(requireUser(locals).id)
});

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const data = await readForm(request);
		const name = normalizeName(field(data, 'name'));
		const interests = field(data, 'interests').replace(/\r\n/g, '\n').trim();
		const nameProblem = nameError(name);
		const interestsProblem =
			[...interests].length > INTERESTS_MAX ? `Use at most ${INTERESTS_MAX} characters.` : undefined;
		if (nameProblem || interestsProblem)
			return fail(400, { name, interests, nameProblem, interestsProblem });
		const { id } = requireUser(locals);
		await renameUser(id, name);
		await setInterests(id, interests);
		await forgetInstructions(id);
		await forgetIdeas(id);
		return { saved: true };
	}
};
