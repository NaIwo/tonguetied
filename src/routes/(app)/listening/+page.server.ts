import { fail, redirect } from '@sveltejs/kit';
import { ABOUT_MAX, LISTENING_KINDS } from '#lib/exercises/types.ts';
import { LEVELS } from '#lib/levels.ts';
import { CLIP_FORMS, type ClipKind } from '#lib/listening.ts';
import { findUnit } from '#lib/path.ts';
import { onlyOnce } from '#lib/server/jobs.ts';
import type { Learner } from '#lib/server/learner.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { listClips } from '#lib/server/listening/store.ts';
import { askForClip } from '#lib/server/listening/writer.ts';
import { getPath, type Path } from '#lib/server/path.ts';
import { readForm } from '#lib/server/request.ts';
import { requireLearner } from '#lib/server/user.ts';
import { field } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

/** The unit something new is for: the one that was asked for, or where they are. */
async function unitFor(learner: Learner, asked: string): Promise<Pick<Path, 'unit' | 'shown'>> {
	const unit = findUnit(asked);
	return unit || !learner.followPath ? { unit, shown: [] } : getPath(learner);
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const learner = await requireLearner(locals);
	const { unit, shown } = await unitFor(learner, url.searchParams.get('unit') ?? '');
	const open = unit?.can.findIndex((_, index) => !shown.includes(index)) ?? -1;
	return {
		clips: await listClips(learner.courseId),
		language: learner.learning.code,
		unit: unit && { id: unit.id, title: unit.title, can: unit.can[Math.max(0, open)] ?? '' },
		kinds: LISTENING_KINDS.filter(({ from }) => LEVELS.indexOf(from) <= LEVELS.indexOf(learner.level))
	};
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const learner = await requireLearner(locals);
		const data = await readForm(request);
		// The main button takes what comes next, whatever stands in the fields below it.
		const isNext = data.has('next');
		const about = isNext ? '' : field(data, 'about').replace(/\s+/g, ' ').trim();
		const form = CLIP_FORMS.find((one) => !isNext && one === field(data, 'form')) ?? null;
		const kinds: ClipKind[] = [...LISTENING_KINDS.map(({ kind }) => kind), 'none'];
		const kind = kinds.find((one) => !isNext && one === field(data, 'kind')) ?? null;
		const given = { about, form, kind };
		if ([...about].length > ABOUT_MAX)
			return fail(400, { ...given, aboutError: `Use at most ${ABOUT_MAX} characters.` });
		if (!claudeLimit.hit(learner.userId))
			return fail(429, { ...given, aboutError: TOO_MANY_REQUESTS });
		const { unit } = about ? { unit: null } : await unitFor(learner, field(data, 'unit'));
		const wish = { about, form, kind, unit: unit?.id ?? null };
		const id = await onlyOnce(`clip ${learner.courseId} ${JSON.stringify(wish)}`, () =>
			askForClip(learner, wish)
		);
		redirect(303, `/listening/${id}`);
	}
};
