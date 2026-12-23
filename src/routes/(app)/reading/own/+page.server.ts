import { fail, redirect } from '@sveltejs/kit';
import { claudeLimit, importLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { importBody, importFiles } from '#lib/server/reading/import.ts';
import { readForm } from '#lib/server/request.ts';
import { BUSY, takeUpload } from '#lib/server/uploads.ts';
import { requireLearner } from '#lib/server/user.ts';
import { field } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	await requireLearner(locals);
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const learner = await requireLearner(locals);
		const { userId } = learner;
		const done = await takeUpload(userId, request, async (request) => {
			// Before the files are read, which is most of the work.
			if (!importLimit.hit(userId)) return { status: 429, pasted: '', problem: TOO_MANY_REQUESTS };
			const data = await readForm(request);
			const pasted = field(data, 'text');
			const files = data.getAll('file').filter((file) => file instanceof File && file.size > 0);
			if (!files.length && !pasted.trim())
				return { status: 400, pasted, problem: 'Paste a text or choose a file.' };
			const imported = files.length
				? await importFiles(
						learner,
						await Promise.all(
							(files as File[]).map(async (file) => ({
								name: file.name,
								data: new Uint8Array(await file.arrayBuffer())
							}))
						),
						() => claudeLimit.hit(userId)
					)
				: await importBody(learner, pasted);
			if ('later' in imported) return { status: 429, pasted, problem: imported.later };
			return 'problem' in imported ? { status: 400, pasted, ...imported } : imported;
		});
		if (!done) return fail(429, { pasted: '', importError: BUSY });
		if ('id' in done) redirect(303, `/reading/${done.id}`);
		return fail(done.status, { pasted: done.pasted, importError: done.problem });
	}
};
