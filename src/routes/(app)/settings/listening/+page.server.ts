import { fail } from '@sveltejs/kit';
import { readForm } from '#lib/server/request.ts';
import { requireLearner, requireUser } from '#lib/server/user.ts';
import { getListeningSpeed, setListeningSpeed } from '#lib/server/users.ts';
import { isSpeed } from '#lib/speech.ts';
import { field } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { userId, learning } = await requireLearner(locals);
	return { speed: await getListeningSpeed(userId), learning };
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const speed = Number(field(await readForm(request), 'speed'));
		if (!isSpeed(speed)) return fail(400, { problem: 'Pick one from the list.' });
		await setListeningSpeed(requireUser(locals).id, speed);
		return { saved: true };
	}
};
