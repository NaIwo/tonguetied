import { error } from '@sveltejs/kit';
import { followJob } from '#lib/server/jobs.ts';
import { findText, getPage } from '#lib/server/reading/store.ts';
import { glossJob, noteJob, textJob } from '#lib/server/reading/writer.ts';
import { requireLearner } from '#lib/server/user.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params, url }) => {
	const text = await findText((await requireLearner(locals)).courseId, params.text);
	if (!text) error(404);
	const of = url.searchParams.get('of');
	if (of === 'text') return followJob(textJob(text.id));
	if (of === 'note') return followJob(noteJob(text.id));
	const page = await getPage(text.id, Math.trunc(Number(of)) || 0);
	if (!page) error(404);
	return followJob(glossJob(page.id));
};
