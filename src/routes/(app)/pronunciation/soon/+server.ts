import { error } from '@sveltejs/kit';
import { SAID_MAX } from '#lib/pronunciation.ts';
import { prepareMixUps } from '#lib/server/ear/mix-ups.ts';
import { readForm } from '#lib/server/request.ts';
import { requireLearner } from '#lib/server/user.ts';
import { field } from '#lib/validation.ts';
import type { RequestHandler } from './$types';

/** They are about to say this. Whoever listens gets ready, and nobody waits for it. */
export const POST: RequestHandler = async ({ request, locals }) => {
	const learner = await requireLearner(locals);
	const text = field(await readForm(request), 'text');
	if (!text.trim() || text.length > SAID_MAX) error(400, 'Bad Request');
	await prepareMixUps(learner, [text]);
	return new Response(null, { status: 204 });
};
