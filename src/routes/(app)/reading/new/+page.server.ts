import { fail, redirect } from '@sveltejs/kit';
import { findUnit } from '#lib/path.ts';
import { ABOUT_MAX, isLength } from '#lib/reading.ts';
import { currentJob, onlyOnce } from '#lib/server/jobs.ts';
import { explainedIn } from '#lib/server/learner.ts';
import { claudeLimit, importLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { getPath } from '#lib/server/path.ts';
import { importBody, importFiles } from '#lib/server/reading/import.ts';
import { addText, countTexts } from '#lib/server/reading/store.ts';
import {
	dropIdea,
	ensureIdeas,
	getIdeas,
	ideasJob,
	startWriting
} from '#lib/server/reading/writer.ts';
import { readForm } from '#lib/server/request.ts';
import { BUSY, takeUpload } from '#lib/server/uploads.ts';
import { requireLearner } from '#lib/server/user.ts';
import { field } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const learner = await requireLearner(locals);
	const { courseId } = learner;
	await ensureIdeas(learner);
	const asked = findUnit(url.searchParams.get('unit'));
	const unit = asked ?? (learner.followPath ? (await getPath(learner)).unit : null);
	return {
		unit: unit && { id: unit.id, title: unit.title },
		isFirst: !(await countTexts(courseId)),
		explainedIn: explainedIn(learner).code,
		learning: learner.learning,
		ideasJob: currentJob(ideasJob(courseId)),
		ideas: await getIdeas(courseId)
	};
};

export const actions: Actions = {
	write: async ({ request, locals }) => {
		const { courseId, userId } = await requireLearner(locals);
		const data = await readForm(request);
		const idea = field(data, 'idea');
		const about = (idea || field(data, 'about')).replace(/\s+/g, ' ').trim();
		const given = field(data, 'length');
		const length = isLength(given) ? given : 'medium';
		const unit = findUnit(field(data, 'unit'))?.id ?? null;
		if ([...about].length > ABOUT_MAX)
			return fail(400, { about, length, unit, aboutError: `Use at most ${ABOUT_MAX} characters.` });
		if (!claudeLimit.hit(userId))
			return fail(429, { about, length, unit, aboutError: TOO_MANY_REQUESTS });
		if (idea) await dropIdea(courseId, idea);
		const asked = { about, length };
		const id = await onlyOnce(`text ${courseId} ${unit} ${length} ${about}`, async () => {
			const id = await addText(courseId, asked, unit);
			startWriting({ id, courseId, request: asked, unit });
			return id;
		});
		redirect(303, `/reading/${id}`);
	},

	import: async ({ request, locals }) => {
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
