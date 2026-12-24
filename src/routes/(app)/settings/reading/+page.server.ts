import { fail } from '@sveltejs/kit';
import { isEase, isLength } from '#lib/reading.ts';
import { knownSoFar } from '#lib/server/path.ts';
import { setUsual, usualText } from '#lib/server/reading/usual.ts';
import { readForm } from '#lib/server/request.ts';
import { requireLearner } from '#lib/server/user.ts';
import { field } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, cookies }) => {
	const learner = await requireLearner(locals);
	const [usual, known] = await Promise.all([usualText(cookies, learner.courseId), knownSoFar(learner)]);
	return { level: learner.level, grown: known?.grown ?? 1, usual };
};

export const actions: Actions = {
	default: async ({ request, cookies, url }) => {
		const data = await readForm(request);
		const [length, ease] = [field(data, 'length'), field(data, 'ease')];
		if (!isLength(length) || !isEase(ease)) return fail(400, { error: 'Pick one from the list.' });
		setUsual(cookies, url, { length, ease });
		return { saved: true };
	}
};
