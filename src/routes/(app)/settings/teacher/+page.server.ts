import { fail } from '@sveltejs/kit';
import { ALOUD, IN_WRITING } from '#lib/corrections.ts';
import { canJudge } from '#lib/server/ear/judge.ts';
import { changeSettings } from '#lib/server/learner.ts';
import { readForm } from '#lib/server/request.ts';
import { requireUser } from '#lib/server/user.ts';
import {
	getCorrectionSettings,
	getSettings,
	setCorrectionSettings,
	setTeacherStyle
} from '#lib/server/users.ts';
import { isTeacherStyle } from '#lib/teacher-styles.ts';
import { field } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { id } = requireUser(locals);
	const [{ teacherStyle, learningLanguage }, corrections] = await Promise.all([
		getSettings(id),
		getCorrectionSettings(id)
	]);
	return {
		style: teacherStyle,
		corrections,
		canJudge: learningLanguage !== null && (await canJudge(id, learningLanguage))
	};
};

export const actions: Actions = {
	style: async ({ request, locals }) => {
		const { id } = requireUser(locals);
		const style = field(await readForm(request), 'style');
		if (!isTeacherStyle(style)) return fail(400, { problem: 'Pick one from the list.' });
		await changeSettings(id, () => setTeacherStyle(id, style));
	},

	/** Goes along with the next message, so nothing that is prepared has to change. */
	corrections: async ({ request, locals }) => {
		const form = await readForm(request);
		const correctsInWriting = IN_WRITING.find((one) => one === form.get('writing'));
		if (!correctsInWriting) return fail(400, { correctionsProblem: 'Pick one from the list.' });
		// The others are only there for those who can talk.
		const correctsAloud = ALOUD.find((one) => one === form.get('aloud'));
		const pronunciation = field(form, 'pronunciation');
		await setCorrectionSettings(requireUser(locals).id, {
			correctsInWriting,
			...(correctsAloud && { correctsAloud }),
			...(pronunciation && { correctsPronunciation: pronunciation === 'on' })
		});
		return { saved: true };
	}
};
