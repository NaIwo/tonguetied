import { fail, redirect } from '@sveltejs/kit';
import { readForm } from '#lib/server/request.ts';
import { requireLearner } from '#lib/server/user.ts';
import { directionsOf } from '#lib/server/words/reviews.ts';
import { addWords } from '#lib/server/words/store.ts';
import { field } from '#lib/validation.ts';
import { TERM_MAX } from '#lib/words.ts';
import type { Actions, PageServerLoad } from './$types';

const LINES_MAX = 100;

export const load: PageServerLoad = async ({ locals }) => {
	await requireLearner(locals);
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const learner = await requireLearner(locals);
		const text = field(await readForm(request), 'own').slice(0, 20_000);
		const lines = text.split('\n').filter((line) => line.trim());
		if (!lines.length) return fail(400, { own: text, ownError: 'Enter a word.' });
		if (lines.length > LINES_MAX)
			return fail(400, { own: text, ownError: `At most ${LINES_MAX} lines at once.` });
		// "la mesa = stół", also as copied from a list or a table.
		const drafts = lines.map((line) => {
			const [term = '', ...meaning] = line.split(/\s*[=\t]\s*|\s+[–—-]\s+/);
			return { term: term.slice(0, TERM_MAX), meaning: meaning.join(', '), draft: true };
		});
		await addWords(learner, drafts, await directionsOf(learner.userId));
		redirect(303, '/words?group=added');
	}
};
