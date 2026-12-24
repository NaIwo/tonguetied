import { redirect } from '@sveltejs/kit';
import { unitsOf } from '#lib/path.ts';
import { listBelongings } from '#lib/server/belongings.ts';
import { changeSettings } from '#lib/server/learner.ts';
import { setFollowPath, startPathAgain } from '#lib/server/path.ts';
import { readForm } from '#lib/server/request.ts';
import { requireLearner } from '#lib/server/user.ts';
import { setLevel } from '#lib/server/users.ts';
import { field } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const learner = await requireLearner(locals);
	const { path, things } = await listBelongings(learner);
	if (!path.length) redirect(303, '/settings/start-over');
	const { level, learning } = learner;
	return { language: learning.code, level, first: unitsOf(level)[0]?.title ?? '', path, things };
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const { userId, courseId, learning } = await requireLearner(locals);
		const data = await readForm(request);
		// They may be learning another one by now, on another device.
		if (field(data, 'language') !== learning.code) redirect(303, '/settings/start-over');
		if (field(data, 'level') === 'A1')
			await changeSettings(userId, () => setLevel(userId, learning.code, 'A1'));
		await startPathAgain(courseId);
		await setFollowPath(userId, true);
		redirect(303, '/today');
	}
};
