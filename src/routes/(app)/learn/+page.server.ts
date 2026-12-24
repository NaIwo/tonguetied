import { error, redirect } from '@sveltejs/kit';
import { askForGuide } from '#lib/server/learn/writer.ts';
import { claudeLimit } from '#lib/server/limits.ts';
import { getPath, unitFor } from '#lib/server/path.ts';
import { readForm } from '#lib/server/request.ts';
import { requireLearner } from '#lib/server/user.ts';
import { field } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

/** There is nothing here but the lesson of the topic they are on. */
export const load: PageServerLoad = async ({ locals }) => {
	const { unit } = await getPath(await requireLearner(locals));
	redirect(303, unit ? `/learn/${unit.id}` : '/path');
};

export const actions: Actions = {
	/** The guided lesson of a `unit`, or of the one they are on. */
	start: async ({ request, locals }) => {
		const learner = await requireLearner(locals);
		const unit = (await unitFor(learner, field(await readForm(request), 'unit'))) ?? (await getPath(learner)).unit;
		if (!unit) error(400, 'There is no such topic.');
		// Over the limit, its page offers to start it.
		if (claudeLimit.hit(learner.userId)) await askForGuide(learner, unit);
		redirect(303, `/learn/${unit.id}`);
	}
};
