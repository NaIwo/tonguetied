import { fail, redirect } from '@sveltejs/kit';
import { ABOUT_MAX, ANSWER_MODES, PRACTICE_KINDS } from '#lib/exercises/types.ts';
import { canJudge } from '#lib/server/ear/judge.ts';
import { onlyOnce } from '#lib/server/jobs.ts';
import { listOpenMistakes } from '#lib/server/learner.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { getPath } from '#lib/server/path.ts';
import { unfinishedRound, YOUR_MISTAKES } from '#lib/server/practice/rounds.ts';
import { beginRound, kindsFor } from '#lib/server/practice/writer.ts';
import { canTalkAgain, isQuiet } from '#lib/server/quiet.ts';
import { readForm } from '#lib/server/request.ts';
import { requireLearner } from '#lib/server/user.ts';
import { getPracticeSettings } from '#lib/server/users.ts';
import { field } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const learner = await requireLearner(locals);
	const { courseId, level, userId, followPath, learning } = learner;
	const [settings, path, unfinished, mistakes, listens] = await Promise.all([
		getPracticeSettings(userId),
		followPath ? getPath(learner) : null,
		unfinishedRound(courseId),
		listOpenMistakes(courseId),
		canJudge(userId, learning.code)
	]);
	return {
		mode: settings.answerMode,
		unit: path?.unit?.title ?? null,
		kinds: kindsFor(level, settings.unwantedKinds, listens).map(({ kind, name }) => ({ kind, name })),
		unfinished,
		mistakes: mistakes.length,
		yourMistakes: YOUR_MISTAKES
	};
};

export const actions: Actions = {
	start: async ({ request, locals, cookies, url }) => {
		const learner = await requireLearner(locals);
		const { courseId, userId } = learner;
		const data = await readForm(request);
		const about = (field(data, 'mistakes') || field(data, 'about')).replace(/\s+/g, ' ').trim();
		const kind = PRACTICE_KINDS.find((one) => one.kind === field(data, 'kind'))?.kind ?? null;
		const mode =
			ANSWER_MODES.find((one) => one === field(data, 'mode')) ??
			(await getPracticeSettings(userId)).answerMode;
		if ([...about].length > ABOUT_MAX)
			return fail(400, { about, mode, aboutError: `Use at most ${ABOUT_MAX} characters.` });
		const isAloud = kind === 'aloud';
		if (isAloud) canTalkAgain(cookies, url);
		// Those are made without Claude.
		else if (!claudeLimit.hit(userId)) return fail(429, { about, mode, error: TOO_MANY_REQUESTS });
		const id = await onlyOnce(`round ${courseId} ${kind} ${mode} ${about}`, () =>
			beginRound(learner, { about, kind, mode, isQuiet: isQuiet(cookies) })
		);
		if (!id) return fail(400, { about, mode, error: 'Save some words first.' });
		redirect(303, `/practice/${id}`);
	}
};
