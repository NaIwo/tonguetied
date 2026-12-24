import { error, fail, redirect } from '@sveltejs/kit';
import { VOICES } from '#lib/listening.ts';
import { ElevenLabsError } from '#lib/server/elevenlabs.ts';
import { onlyOnce } from '#lib/server/jobs.ts';
import { keyLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { readForm } from '#lib/server/request.ts';
import { requireLearner } from '#lib/server/user.ts';
import { offerVoices, takeVoice } from '#lib/server/voice/library.ts';
import { getNatural, log } from '#lib/server/voice/natural.ts';
import { field } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

const SETTINGS = '/settings/listening#voices';

const PROBLEMS: Partial<Record<ElevenLabsError['failure'], string>> = {
	key: 'ElevenLabs does not accept your key any more.',
	permission: 'Your key may not add voices. Give it write access to “Voices” at ElevenLabs.',
	refused: 'Your ElevenLabs plan does not include voices of the library.',
	credits: 'Your ElevenLabs plan does not include voices of the library.',
	unreachable: 'ElevenLabs does not answer. Try again later.',
	busy: 'ElevenLabs does not answer. Try again later.'
};
function describeFailure(problem: unknown, otherwise: string) {
	if (!(problem instanceof ElevenLabsError)) throw problem;
	log(problem);
	return PROBLEMS[problem.failure] ?? otherwise;
}

const roleOf = (role: string) => VOICES.find((one) => one === role) ?? error(404, 'Not Found');

export const load: PageServerLoad = async ({ locals, params }) => {
	const role = roleOf(params.role);
	const { userId, learning } = await requireLearner(locals);
	const natural = await getNatural(userId);
	if (!natural?.key) redirect(303, SETTINGS);
	const about = { role, learning };
	try {
		const voices = await offerVoices(userId, natural, learning.code, role);
		return { ...about, voices: voices.map(({ id, name, about }) => ({ id, name, about })), problem: null };
	} catch (problem) {
		return { ...about, voices: [], problem: describeFailure(problem, 'The library cannot be opened now.') };
	}
};

export const actions: Actions = {
	default: async ({ request, locals, params }) => {
		const role = roleOf(params.role);
		const { userId, learning } = await requireLearner(locals);
		const id = field(await readForm(request), 'voice');
		if (!keyLimit.hit(userId)) return fail(429, { error: TOO_MANY_REQUESTS });
		try {
			const isThere = await onlyOnce(`voice ${userId} ${role} ${id}`, () => takeVoice(userId, learning.code, role, id));
			if (!isThere) return fail(400, { error: 'This voice is no longer there. Pick another one.' });
		} catch (problem) {
			return fail(400, { error: describeFailure(problem, 'This voice cannot be added. Pick another one.') });
		}
		redirect(303, SETTINGS);
	}
};
