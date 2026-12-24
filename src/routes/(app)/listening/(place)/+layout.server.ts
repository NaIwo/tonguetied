import { waitingFor } from '#lib/begun.ts';
import { LISTENING_KINDS } from '#lib/exercises/types.ts';
import { LEVELS } from '#lib/levels.ts';
import { CLIP_LENGTHS, type ClipLength } from '#lib/listening.ts';
import { minutesToListen } from '#lib/minutes.ts';
import { fewOf, listBegun } from '#lib/server/begun.ts';
import { clockFor } from '#lib/server/day.ts';
import { countOf, lengthFor, planFor } from '#lib/server/listening/plan.ts';
import { lastLength } from '#lib/server/listening/store.ts';
import { knownSoFar, unitFor } from '#lib/server/path.ts';
import { requireLearner } from '#lib/server/user.ts';
import { getPracticeSettings } from '#lib/server/users.ts';
import { listSteps } from '#lib/server/ways.ts';
import type { LayoutServerLoad } from './$types';

/** The place itself, which stays in sight under the question before a recording, see `new`. */
export const load: LayoutServerLoad = async ({ locals, cookies, url, depends }) => {
	depends('app:begun');
	const learner = await requireLearner(locals);
	const { courseId, level, userId } = learner;
	const [settings, unit, begun, last, known] = await Promise.all([
		getPracticeSettings(userId),
		unitFor(learner),
		listBegun(learner, clockFor(cookies), 'listening'),
		lastLength(courseId),
		knownSoFar(learner)
	]);
	const steps = unit && (await listSteps(courseId, [unit.id])).get(unit.id)!.steps;
	const length = lengthFor(level, last);
	const planOf = (minutes: ClipLength) => planFor(level, null, settings, minutes, known);
	const plan = planOf(length);
	const questions = countOf(plan);
	const kinds = LISTENING_KINDS.filter(({ from }) => LEVELS.indexOf(from) <= LEVELS.indexOf(level));
	const open = begun.find((one) => one.state.is === 'begun' && one.unit === (unit?.id ?? null));
	return {
		/** In minutes. */
		length,
		questions,
		minutes: minutesToListen(plan.words, questions),
		/** What the lengths come to in the first topics, when there is no filling a minute. */
		words: known?.isNew ? CLIP_LENGTHS.map((one) => planOf(one).words) : null,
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
