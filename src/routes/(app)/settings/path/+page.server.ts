import { fail } from '@sveltejs/kit';
import { setFollowPath } from '#lib/server/path.ts';
import { readForm } from '#lib/server/request.ts';
import { requireUser } from '#lib/server/user.ts';
import { getSettings } from '#lib/server/users.ts';
import { field } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => ({
	isFollowed: (await getSettings(requireUser(locals).id)).followPath
});

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const follow = field(await readForm(request), 'follow');
		if (follow !== 'on' && follow !== 'off') return fail(400, { problem: 'Pick one of the two.' });
		await setFollowPath(requireUser(locals).id, follow === 'on');
	}
};
