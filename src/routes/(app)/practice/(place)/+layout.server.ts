import { waitingFor } from '#lib/begun.ts';
import { PRACTICE_KINDS } from '#lib/exercises/types.ts';
import { fewOf, listBegun } from '#lib/server/begun.ts';
import { clockFor } from '#lib/server/day.ts';
import { canJudge } from '#lib/server/ear/judge.ts';
import { countMistakes } from '#lib/server/learner.ts';
import { unitFor } from '#lib/server/path.ts';
import { listLearning } from '#lib/server/practice/own.ts';
import { kindsFor } from '#lib/server/practice/writer.ts';
import { isQuiet } from '#lib/server/quiet.ts';
import { requireLearner } from '#lib/server/user.ts';
import { getPracticeSettings } from '#lib/server/users.ts';
import { listSteps } from '#lib/server/ways.ts';
import type { LayoutServerLoad } from './$types';

const WEEK = 7;

/** The place itself, which stays in sight under the question before a round, see `new`. */
export const load: LayoutServerLoad = async ({ locals, cookies, url, depends }) => {
	depends('app:begun');
	const learner = await requireLearner(locals);
	const { courseId, level, userId, learning } = learner;
	const clock = clockFor(cookies);
	const [settings, unit, begun, mistakes, words, listens] = await Promise.all([
		getPracticeSettings(userId),
		unitFor(learner),
		listBegun(learner, clock, 'practice'),
		countMistakes(courseId, clock.startOfDay(1 - WEEK)),
		listLearning(courseId),
		canJudge(userId, learning.code)
	]);
	const steps = unit && (await listSteps(courseId, [unit.id])).get(unit.id)!.steps;
	const all = kindsFor(level, [], listens).length;
	const kinds = kindsFor(level, settings.unwantedKinds, listens);
	const open = begun.find((one) => one.state.is === 'begun' && one.unit === (unit?.id ?? null));
	const waiting = unit && waitingFor(begun, unit.id, 'practice');
	return {
		length: settings.roundLength,
		mode: settings.answerMode,
		topic: unit &&
			steps && {
				...{ id: unit.id, title: unit.title, goal: unit.goal },
				step: steps.findIndex(({ way }) => way === 'practice') + 1,
				of: steps.length,
				/** What there is about it already, so that nobody gets a second one. */
				href: waiting,
				isTalkedAbout: Boolean(steps.find(({ way }) => way === 'lesson')?.isDone)
			},
		/** A round about it that they are in the middle of. */
		open: open?.state.is === 'begun' ? { href: open.href, ...open.state } : null,
		mistakes,
		words: words.length,
		kinds: kinds.map(({ kind }) => PRACTICE_KINDS.find((one) => one.kind === kind)!),
		allKinds: all,
		earlier: fewOf(begun.filter((one) => one !== open), url),
		/** Null when nobody listens to them anyway. */
		isQuiet: listens ? isQuiet(cookies) : null
	};
};
