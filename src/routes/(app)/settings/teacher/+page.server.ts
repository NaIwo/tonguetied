import { fail } from '@sveltejs/kit';
import { readForm } from '#lib/server/request.ts';
import { forgetInstructions } from '#lib/server/teacher/lessons.ts';
import { requireUser } from '#lib/server/user.ts';
import { getSettings, setModels, setTeacherStyle } from '#lib/server/users.ts';
import { isTeacherStyle } from '#lib/teacher-styles.ts';
import { field, modelError } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => ({
	settings: await getSettings(requireUser(locals).id)
});

export const actions: Actions = {
	style: async ({ request, locals }) => {
		const { id } = requireUser(locals);
		const style = field(await readForm(request), 'style');
		if (!isTeacherStyle(style)) return fail(400, { styleError: 'Pick one from the list.' });
		await setTeacherStyle(id, style);
		await forgetInstructions(id);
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
		return { modelsSaved: true };
	}
};
