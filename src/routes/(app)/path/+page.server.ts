import { error, fail, redirect } from '@sveltejs/kit';
import { isLevel, nextLevel } from '#lib/levels.ts';
import { findUnit, type Unit } from '#lib/path.ts';
import { getConnection } from '#lib/server/claude-login.ts';
import { clockFor } from '#lib/server/day.ts';
import { changeSettings, type Learner } from '#lib/server/learner.ts';
import { chooseUnit, getPath, reopenUnit, setFollowPath, setUnitState } from '#lib/server/path.ts';
import { readForm } from '#lib/server/request.ts';
import { levelsOf, listTraces, stopsOf } from '#lib/server/road.ts';
import { listUnfinished } from '#lib/server/today.ts';
import { requireLearner } from '#lib/server/user.ts';
import { getOwner, setLevel } from '#lib/server/users.ts';
import { nextIn } from '#lib/server/ways.ts';
import { field } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url, cookies }) => {
	const learner = await requireLearner(locals);
	const { courseId, followPath } = learner;
	const path = await getPath(learner);
	const current = followPath ? path.unit : null;
	const asked = url.searchParams.get('level') ?? '';
	const level = isLevel(asked) ? asked : (current?.level ?? learner.level);
	const stops = stopsOf(path, learner, level);
	const isHere = current?.level === level;
	const [traces, unfinished, { state }] = await Promise.all([
		listTraces(courseId, stops.map(({ id }) => id)),
		isHere ? listUnfinished(learner) : [],
		getConnection()
	]);
	// As on Today: what they are in the middle of goes before anything new.
	const begun = unfinished.filter(({ unit }) => unit === current?.id);
	const next = isHere ? await nextIn(courseId, current.id, begun.map(({ way }) => way)) : null;
	const isConnected = state !== 'signed-out';
	const owner = isConnected ? null : await getOwner();
	const { dateOf } = clockFor(cookies);
	return {
		isFollowed: followPath,
		isConnected,
		/** Who has to connect Claude, unless it is this very person. */
		owner: owner && owner.id !== learner.userId ? owner.name : null,
		character: learner.teacherStyle,
		learning: learner.learning.code,
		level,
		levels: levelsOf(path),
		/** Offered once nothing of their own level is left. */
		nextLevel: path.unit || level !== learner.level ? null : nextLevel(learner.level),
		current: isHere ? current.id : null,
		/** What to press first in the current unit. */
		next,
		begun: begun[0] ? { href: begun[0].href, way: begun[0].way } : null,
		stops: stops.map((stop) => ({ ...stop, traces: (traces.get(stop.id) ?? []).map((trace) => ({ ...trace, day: dateOf(trace.at) })) }))
	};
};

/** An action for the unit in the form. */
const withUnit =
	(work: (learner: Learner, unit: Unit) => Promise<unknown>) =>
	async ({ request, locals }: { request: Request; locals: App.Locals }) => {
		const learner = await requireLearner(locals);
		const unit = findUnit(field(await readForm(request), 'unit'));
		if (!unit) error(400, 'There is no such unit.');
		await work(learner, unit);
	};

export const actions: Actions = {
	start: withUnit(async ({ courseId, userId, followPath }, unit) => {
		await chooseUnit(courseId, unit);
		if (!followPath) await setFollowPath(userId, true);
		redirect(303, '/today');
	}),
	undo: withUnit(({ courseId }, unit) => reopenUnit(courseId, unit)),
	know: withUnit(({ courseId }, { id }) => setUnitState(courseId, id, 'claimed')),
	skip: withUnit(({ courseId }, { id }) => setUnitState(courseId, id, 'skipped')),

	follow: async ({ request, locals }) => {
		const { userId } = await requireLearner(locals);
		const follow = field(await readForm(request), 'follow');
		if (follow !== 'on' && follow !== 'off') return fail(400);
		await setFollowPath(userId, follow === 'on');
	},

	/** On to the next level, but only from the one the button was made for. */
	next: async ({ request, locals }) => {
		const learner = await requireLearner(locals);
		const { userId, learning, level } = learner;
		const target = field(await readForm(request), 'level');
		const next = nextLevel(level);
		if (next && next === target && !(await getPath(learner)).unit)
			await changeSettings(userId, () => setLevel(userId, learning.code, next));
		redirect(303, '/today');
	}
};
