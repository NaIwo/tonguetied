import { fail } from '@sveltejs/kit';
import { isSection } from '#lib/reading.ts';
import { TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { renewIdeas } from '#lib/server/reading/ideas.ts';
import { startText } from '#lib/server/reading/start.ts';
import { areMarked, markWords } from '#lib/server/reading/usual.ts';
import { readForm } from '#lib/server/request.ts';
import { requireLearner } from '#lib/server/user.ts';
import { field } from '#lib/validation.ts';
import type { Actions } from './$types';

export const actions: Actions = {
	start: startText,

	/** Whether their words stand out in texts. */
	marks: ({ cookies, url }) => markWords(cookies, url, !areMarked(cookies)),

	/** Has other covers put on a shelf. */
	other: async ({ request, locals }) => {
		const learner = await requireLearner(locals);
		const kind = field(await readForm(request), 'kind');
		if (!isSection(kind)) return fail(400, { error: 'Pick one from the list.' });
		const others = await renewIdeas(learner, kind);
		if (!others) return fail(429, { of: kind, error: TOO_MANY_REQUESTS });
		return { awaited: others === 'awaited' ? kind : null };
	}
};
