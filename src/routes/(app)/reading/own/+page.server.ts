import { fail, redirect } from '@sveltejs/kit';
import { linkIn } from '#lib/reading.ts';
import { claudeLimit, importLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { importBody, importFiles, importLink } from '#lib/server/reading/import.ts';
import { setSources } from '#lib/server/reading/store.ts';
import { readForm } from '#lib/server/request.ts';
import { BUSY, takeUpload } from '#lib/server/uploads.ts';
import { requireLearner } from '#lib/server/user.ts';
import { field } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	await requireLearner(locals);
};

/** `from` is the link of a page that would not open, and whose text they copy by hand. */
const refuse = (status: number, importError: string, { pasted = '', from = '', areFiles = false } = {}) =>
	fail(status, { importError, pasted, from, areFiles });

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const learner = await requireLearner(locals);
		const { userId } = learner;
		const done = await takeUpload(userId, request, async (request) => {
			// Before the files are read, which is most of the work.
			if (!importLimit.hit(userId)) return refuse(429, TOO_MANY_REQUESTS);
			const data = await readForm(request);
			const mayAsk = () => claudeLimit.hit(userId);
			const files = data.getAll('file').filter((file) => file instanceof File && file.size > 0);
			if (files.length) {
				const imported = await importFiles(
					learner,
					await Promise.all(
						(files as File[]).map(async (file) => ({
							name: file.name,
							data: new Uint8Array(await file.arrayBuffer())
						}))
					),
					mayAsk
				);
				if ('later' in imported) return refuse(429, imported.later, { areFiles: true });
				return 'id' in imported ? imported : refuse(400, imported.problem, { areFiles: true });
			}
			const pasted = field(data, 'text');
			const from = linkIn(field(data, 'from'))?.href ?? '';
			if (!pasted.trim()) return refuse(400, 'Paste a text or a link.', { from });
			const link = linkIn(pasted);
			if (link) {
				const imported = await importLink(learner, link, mayAsk);
				if ('id' in imported) return imported;
				if ('later' in imported) return refuse(429, imported.later, { pasted });
				return refuse(400, imported.problem, imported.isByHand ? { from: link.href } : { pasted });
			}
			const imported = await importBody(learner, pasted);
			if ('problem' in imported) return refuse(400, imported.problem, { pasted, from });
			if (from) await setSources(imported.id, [from]);
			return imported;
		});
		if (!done) return refuse(429, BUSY);
		if ('id' in done) redirect(303, `/reading/${done.id}`);
		return done;
	}
};
