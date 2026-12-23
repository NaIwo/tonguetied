import { error, redirect } from '@sveltejs/kit';
import { isLevel, nextLevel } from '#lib/levels.ts';
import { findUnit, toLearner, unitsOf } from '#lib/path.ts';
import { forgetIdeas } from '#lib/server/learner.ts';
import { chooseUnit, getPath, setFollowPath, setUnitState } from '#lib/server/path.ts';
import { readForm } from '#lib/server/request.ts';
import { forgetInstructions } from '#lib/server/teacher/lessons.ts';
import { requireLearner } from '#lib/server/user.ts';
import { setLevel } from '#lib/server/users.ts';
import { field } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const learner = await requireLearner(locals);
	const { unit: current, states, progress } = await getPath(learner);
	const asked = url.searchParams.get('level') ?? '';
	const level = isLevel(asked) ? asked : (current?.level ?? learner.level);
	return {
		isFollowed: learner.followPath,
		level,
		learning: learner.learning.name,
		/** Offered once nothing of their own level is left. */
		next: current || level !== learner.level ? null : nextLevel(learner.level),
		units: unitsOf(level).map(({ id, title, can, grammar }) => ({
			id,
			title,
			can: can.map((text, index) => ({
				text: toLearner(text),
				isShown: progress.get(id)?.includes(index) ?? false
			})),
			grammar: grammar[learner.learning.code] ?? '',
			state: learner.followPath && id === current?.id ? ('current' as const) : (states.get(id) ?? null)
		}))
	};
};

/** An action for the unit in the form. */
const withUnit =
	(work: (learner: Awaited<ReturnType<typeof requireLearner>>, unit: string) => Promise<unknown>) =>
	async ({ request, locals }: { request: Request; locals: App.Locals }) => {
		const learner = await requireLearner(locals);
		const unit = findUnit(field(await readForm(request), 'unit'));
		if (!unit) error(400, 'There is no such unit.');
		await work(learner, unit.id);
	};

export const actions: Actions = {
	start: withUnit(async ({ courseId, userId, followPath }, unit) => {
		await chooseUnit(courseId, unit);
		if (!followPath) await setFollowPath(userId, true);
		redirect(303, '/today');
	}),
	know: withUnit(({ courseId }, unit) => setUnitState(courseId, unit, 'claimed')),
	skip: withUnit(({ courseId }, unit) => setUnitState(courseId, unit, 'skipped')),
	open: withUnit(({ courseId }, unit) => setUnitState(courseId, unit, null)),

	follow: async ({ locals }) => {
		await setFollowPath((await requireLearner(locals)).userId, true);
	},

	/** On to the next level. */
	next: async ({ locals }) => {
		const { userId, learning, level } = await requireLearner(locals);
		const next = nextLevel(level);
		if (next) {
			await setLevel(userId, learning.code, next);
			await forgetInstructions(userId);
			await forgetIdeas(userId);
		}
		redirect(303, '/today');
	}
};
