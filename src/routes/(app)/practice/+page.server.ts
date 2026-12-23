import { fail, redirect } from '@sveltejs/kit';
import { ABOUT_MAX, ANSWER_MODES, PRACTICE_KINDS } from '#lib/exercises/types.ts';
import { onlyOnce } from '#lib/server/jobs.ts';
import { listOpenMistakes } from '#lib/server/learner.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { unitFor } from '#lib/server/path.ts';
import { unfinishedRound, YOUR_MISTAKES } from '#lib/server/practice/rounds.ts';
import { beginRound, kindsFor } from '#lib/server/practice/writer.ts';
import { readForm } from '#lib/server/request.ts';
import { placeIn } from '#lib/server/today.ts';
import { requireLearner } from '#lib/server/user.ts';
import { getPracticeSettings } from '#lib/server/users.ts';
import { field } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const learner = await requireLearner(locals);
	const { courseId, level, userId } = learner;
	const [settings, unit, open, mistakes] = await Promise.all([
		getPracticeSettings(userId),
		unitFor(learner),
		unfinishedRound(courseId),
		listOpenMistakes(courseId)
	]);
	return {
		mode: settings.answerMode,
		unit: unit && { id: unit.id, title: unit.title },
		kinds: kindsFor(level, settings.unwantedKinds).map(({ kind, name }) => ({ kind, name })),
		open: open && {
			...{ href: `/practice/${open.id}`, title: open.title },
			detail: placeIn(open.done, open.total)
		},
		mistakes: mistakes.length,
		yourMistakes: YOUR_MISTAKES
	};
};

export const actions: Actions = {
	start: async ({ request, locals }) => {
		const learner = await requireLearner(locals);
		const { courseId, userId } = learner;
		const data = await readForm(request);
		const given = field(data, 'mistakes') || (data.get('unit') ? '' : field(data, 'about'));
		const about = given.replace(/\s+/g, ' ').trim();
		const kind = PRACTICE_KINDS.find((one) => one.kind === field(data, 'kind'))?.kind ?? null;
		const mode =
			ANSWER_MODES.find((one) => one === field(data, 'mode')) ??
			(await getPracticeSettings(userId)).answerMode;
		if ([...about].length > ABOUT_MAX)
			return fail(400, { about, mode, aboutError: `Use at most ${ABOUT_MAX} characters.` });
		if (!claudeLimit.hit(userId)) return fail(429, { about, mode, error: TOO_MANY_REQUESTS });
		const id = await onlyOnce(`round ${courseId} ${kind} ${mode} ${about}`, () =>
			beginRound(learner, { about, kind, mode })
		);
		redirect(303, `/practice/${id}`);
	}
};
