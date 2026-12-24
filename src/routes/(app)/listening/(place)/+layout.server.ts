import { waitingFor } from '#lib/begun.ts';
import { LISTENING_KINDS } from '#lib/exercises/types.ts';
import { LEVELS } from '#lib/levels.ts';
import { minutesWith } from '#lib/listening.ts';
import { fewOf, listBegun } from '#lib/server/begun.ts';
import { clockFor } from '#lib/server/day.ts';
import { countOf, lengthFor, planFor } from '#lib/server/listening/plan.ts';
import { lastLength } from '#lib/server/listening/store.ts';
import { unitFor } from '#lib/server/path.ts';
import { requireLearner } from '#lib/server/user.ts';
import { getPracticeSettings } from '#lib/server/users.ts';
import { listSteps } from '#lib/server/ways.ts';
import type { LayoutServerLoad } from './$types';

/** The place itself, which stays in sight under the question before a recording, see `new`. */
export const load: LayoutServerLoad = async ({ locals, cookies, url, depends }) => {
	depends('app:begun');
	const learner = await requireLearner(locals);
	const { courseId, level, userId } = learner;
	const [settings, unit, begun, last] = await Promise.all([
		getPracticeSettings(userId),
		unitFor(learner),
		listBegun(learner, clockFor(cookies), 'listening'),
		lastLength(courseId)
	]);
	const steps = unit && (await listSteps(courseId, [unit.id])).get(unit.id)!.steps;
	const length = lengthFor(level, last);
	const questions = countOf(planFor(level, null, settings, length));
	const kinds = LISTENING_KINDS.filter(({ from }) => LEVELS.indexOf(from) <= LEVELS.indexOf(level));
	const open = begun.find((one) => one.state.is === 'begun' && one.unit === (unit?.id ?? null));
	return {
		/** In minutes. */
		length,
		questions,
		minutes: minutesWith(length, questions),
		topic: unit &&
			steps && {
				...{ id: unit.id, title: unit.title, goal: unit.goal },
				step: steps.findIndex(({ way }) => way === 'listening') + 1,
				of: steps.length,
				/** What there is about it already, so that nobody gets a second one. */
				href: waitingFor(begun, unit.id, 'listening')
			},
		/** A recording about it that they are in the middle of. */
		open: open?.state.is === 'begun' ? { href: open.href, ...open.state } : null,
		kinds: kinds.filter(({ kind }) => !settings.unwantedKinds.includes(kind)).length,
		allKinds: kinds.length,
		earlier: fewOf(begun.filter((one) => one !== open), url)
	};
};
