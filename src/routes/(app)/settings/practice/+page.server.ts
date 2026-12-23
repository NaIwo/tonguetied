import { fail } from '@sveltejs/kit';
import { ANSWER_MODES, PRACTICE_KINDS, ROUND_LENGTHS } from '#lib/exercises/types.ts';
import { readForm } from '#lib/server/request.ts';
import { requireUser } from '#lib/server/user.ts';
import { getPracticeSettings, setPracticeSettings } from '#lib/server/users.ts';
import { field } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => ({
	settings: await getPracticeSettings(requireUser(locals).id)
});

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const data = await readForm(request);
		const answerMode = ANSWER_MODES.find((mode) => mode === field(data, 'mode'));
		const roundLength = ROUND_LENGTHS.find((length) => String(length) === field(data, 'length'));
		const wanted = data.getAll('kind');
		const unwantedKinds = PRACTICE_KINDS.flatMap(({ kind }) => (wanted.includes(kind) ? [] : [kind]));
		if (!answerMode || !roundLength) return fail(400, { error: 'Pick one from the list.' });
		if (unwantedKinds.length === PRACTICE_KINDS.length)
			return fail(400, { error: 'Keep at least one kind.' });
		const strictAccents = field(data, 'accents') === 'on';
		const { id } = requireUser(locals);
		await setPracticeSettings(id, { answerMode, roundLength, strictAccents, unwantedKinds });
		return { saved: true };
	}
};
