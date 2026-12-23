import { fail, redirect } from '@sveltejs/kit';
import { claudeLimit, importLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { importBody, importFiles, importLink, linkIn } from '#lib/server/reading/import.ts';
import { setSources } from '#lib/server/reading/store.ts';
import { readForm } from '#lib/server/request.ts';
import { BUSY, takeUpload } from '#lib/server/uploads.ts';
import { requireLearner } from '#lib/server/user.ts';
import { field } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	await requireLearner(locals);
};

/** What was sent, to be put right. */
const NOTHING = { given: '', pasted: '', areFiles: false };

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const learner = await requireLearner(locals);
		const { userId } = learner;
		const done = await takeUpload(userId, request, async (request) => {
			// Before the files are read, which is most of the work.
			if (!importLimit.hit(userId)) return { status: 429, ...NOTHING, problem: TOO_MANY_REQUESTS };
			const data = await readForm(request);
			const given = field(data, 'link').trim();
			const pasted = field(data, 'text');
			const mayAsk = () => claudeLimit.hit(userId);
			const files = data.getAll('file').filter((file) => file instanceof File && file.size > 0);
			const sent = { given, pasted, areFiles: files.length > 0 };
			// A link is one wherever it has been pasted.
			const from = linkIn(given);
			const link = linkIn(pasted) ?? (pasted.trim() ? null : from);
			if (!files.length && !link && !pasted.trim())
				return { status: 400, ...sent, problem: given ? 'This is not a link.' : 'Paste a link or a text.' };
			const imported = files.length
				? await importFiles(
						learner,
						await Promise.all(
							(files as File[]).map(async (file) => ({
								name: file.name,
								data: new Uint8Array(await file.arrayBuffer())
							}))
						),
						mayAsk
					)
				: link
					? await importLink(learner, link, mayAsk)
					: await importBody(learner, pasted);
			// They have copied by hand what we could not open.
			if ('id' in imported && !link && !files.length && from) await setSources(imported.id, [from.href]);
			if ('later' in imported) return { status: 429, ...sent, problem: imported.later };
			return 'problem' in imported ? { status: 400, ...sent, ...imported } : imported;
		});
		if (!done) return fail(429, { ...NOTHING, importError: BUSY });
		if ('id' in done) redirect(303, `/reading/${done.id}`);
		const { status, problem, ...sent } = done;
		return fail(status, { ...sent, importError: problem });
	}
};
