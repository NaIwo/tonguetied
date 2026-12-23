import { fail } from '@sveltejs/kit';
import { readForm } from '#lib/server/request.ts';
import { forgetInstructions } from '#lib/server/teacher/lessons.ts';
import { requireUser } from '#lib/server/user.ts';
import { getSettings, setTeacherStyle } from '#lib/server/users.ts';
import { isTeacherStyle } from '#lib/teacher-styles.ts';
import { field } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => ({
	style: (await getSettings(requireUser(locals).id)).teacherStyle
});

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const { id } = requireUser(locals);
		const style = field(await readForm(request), 'style');
		if (!isTeacherStyle(style)) return fail(400, { problem: 'Pick one from the list.' });
		await setTeacherStyle(id, style);
		await forgetInstructions(id);
	}
};
