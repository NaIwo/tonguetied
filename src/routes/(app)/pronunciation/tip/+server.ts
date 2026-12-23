import { error, json } from '@sveltejs/kit';
import { ClaudeError, explainFailure } from '#lib/server/claude.ts';
import { tipFor } from '#lib/server/ear/tips.ts';
import { findHardWord } from '#lib/server/learner.ts';
import { TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { readForm } from '#lib/server/request.ts';
import { requireLearner } from '#lib/server/user.ts';
import { field } from '#lib/validation.ts';
import type { RequestHandler } from './$types';

/** How to say a word that was off. */
export const POST: RequestHandler = async ({ request, locals }) => {
	const learner = await requireLearner(locals);
	const word = await findHardWord(learner.courseId, field(await readForm(request), 'word'));
	if (!word) error(404, 'Not Found');
	try {
		const tip = await tipFor(learner, word);
		return json(tip ? { tip } : { error: TOO_MANY_REQUESTS });
	} catch (error) {
		if (!(error instanceof ClaudeError)) throw error;
		return json({ error: explainFailure(error) });
	}
};
