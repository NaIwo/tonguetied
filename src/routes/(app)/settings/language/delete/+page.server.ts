import { redirect } from '@sveltejs/kit';
import { describeCourse } from '#lib/server/belongings.ts';
import { deleteLanguage } from '#lib/server/delete.ts';
import { readForm } from '#lib/server/request.ts';
import { missingChoice, requireLearner } from '#lib/server/user.ts';
import { field } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => ({
	course: await describeCourse(await requireLearner(locals))
});

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const { userId } = await requireLearner(locals);
		// They may be learning another one by now, on another device.
		await deleteLanguage(userId, field(await readForm(request), 'language'));
		const missing = await missingChoice(userId);
		redirect(303, missing ? `/settings/${missing}` : '/settings');
	}
};
