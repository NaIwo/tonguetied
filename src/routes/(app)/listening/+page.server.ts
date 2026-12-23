import { fail, redirect } from '@sveltejs/kit';
import { ABOUT_MAX, LISTENING_KINDS } from '#lib/exercises/types.ts';
import { LEVELS } from '#lib/levels.ts';
import { CLIP_FORMS, FORM_NAMES, type ClipKind } from '#lib/listening.ts';
import { currentJob, onlyOnce } from '#lib/server/jobs.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { listClips, unfinishedClip } from '#lib/server/listening/store.ts';
import { askForClip, clipJob } from '#lib/server/listening/writer.ts';
import { unitFor } from '#lib/server/path.ts';
import { readForm } from '#lib/server/request.ts';
import { placeIn } from '#lib/server/today.ts';
import { requireLearner } from '#lib/server/user.ts';
import { field } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const learner = await requireLearner(locals);
	const unit = await unitFor(learner);
	const clips = await listClips(learner.courseId);
	const open = unfinishedClip(clips);
	return {
		open: open && {
			...{ href: `/listening/${open.id}`, title: open.title },
			detail: placeIn(open.answered, open.total)
		},
		earlier: clips
			.filter((clip) => clip !== open)
			.map(({ id, title, form, createdAt, answered, total }) => ({
				...{ id, title, at: createdAt },
				isWritten: Boolean(currentJob(clipJob(id))),
				detail: title && answered < total ? placeIn(answered, total) : form ? FORM_NAMES[form] : ''
			})),
		language: learner.learning.code,
		unit: unit && { id: unit.id, title: unit.title },
		kinds: LISTENING_KINDS.filter(({ from }) => LEVELS.indexOf(from) <= LEVELS.indexOf(learner.level))
	};
};

export const actions: Actions = {
	start: async ({ request, locals }) => {
		const learner = await requireLearner(locals);
		const data = await readForm(request);
		const asked = field(data, 'unit');
		const about = asked ? '' : field(data, 'about').replace(/\s+/g, ' ').trim();
		const form = CLIP_FORMS.find((one) => one === field(data, 'form')) ?? null;
		const kinds: ClipKind[] = [...LISTENING_KINDS.map(({ kind }) => kind), 'none'];
		const kind = kinds.find((one) => one === field(data, 'kind')) ?? null;
		const given = { about, form, kind };
		if ([...about].length > ABOUT_MAX)
			return fail(400, { ...given, aboutError: `Use at most ${ABOUT_MAX} characters.` });
		if (!claudeLimit.hit(learner.userId))
			return fail(429, { ...given, error: TOO_MANY_REQUESTS });
		const unit = about ? null : await unitFor(learner, asked);
		const wish = { about, form, kind, unit: unit?.id ?? null };
		const id = await onlyOnce(`clip ${learner.courseId} ${JSON.stringify(wish)}`, () =>
			askForClip(learner, wish)
		);
		redirect(303, `/listening/${id}`);
	}
};
