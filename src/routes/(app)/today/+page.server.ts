import { fail, redirect } from '@sveltejs/kit';
import { nextLevel } from '#lib/levels.ts';
import { toLearner, unitsOf, type Unit } from '#lib/path.ts';
import { getConnection } from '#lib/server/claude-login.ts';
import { clockFor } from '#lib/server/day.ts';
import { currentJob, lastFailure } from '#lib/server/jobs.ts';
import { explainedIn, type Learner } from '#lib/server/learner.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { getPath, stateOf } from '#lib/server/path.ts';
import { aloudDue } from '#lib/server/practice/aloud.ts';
import { getGreeting, getOpening } from '#lib/server/teacher/lessons.ts';
import { answerGreeting, ensureOpening, openingJob, startOpening } from '#lib/server/teacher/teacher.ts';
import { listUnfinished, type Unfinished } from '#lib/server/today.ts';
import { readMessage } from '#lib/server/request.ts';
import { requireLearner } from '#lib/server/user.ts';
import { getOwner } from '#lib/server/users.ts';
import { nextIn } from '#lib/server/ways.ts';
import { getLimits, getQueue } from '#lib/server/words/reviews.ts';
import type { Actions, PageServerLoad } from './$types';

type OnPath = { unit: Unit; shown: number[]; begun: number[] };

/** The unit they are on, and what to do in it. */
async function describe({ courseId, level }: Learner, { unit, shown, begun }: OnPath, open: Unfinished[]) {
	const units = unitsOf(unit.level);
	return {
		id: unit.id,
		title: unit.title,
		/** Only when it is not the level of the course, which is above it already. */
		level: unit.level === level ? null : unit.level,
		place: units.indexOf(unit) + 1,
		of: units.length,
		can: unit.can.map((text, index) => ({ text: toLearner(text), state: stateOf(index, shown, begun) })),
		// What they are in the middle of is above it already.
		...(await nextIn(courseId, unit.id, open.filter((one) => one.unit === unit.id).map(({ way }) => way)))
	};
}

export const load: PageServerLoad = async ({ locals, cookies }) => {
	const learner = await requireLearner(locals);
	const { courseId, userId, followPath } = learner;
	const key = openingJob(courseId);
	const { state } = await getConnection();
	const isConnected = state !== 'signed-out';
	if (state === 'connected') await ensureOpening(learner);
	const job = currentJob(key);
	const [opening, queue, path, owner, unfinished, aloud] = await Promise.all([
		getOpening(courseId),
		getLimits(userId).then((limits) => getQueue(courseId, limits, clockFor(cookies))),
		followPath ? getPath(learner) : null,
		isConnected ? null : getOwner(),
		listUnfinished(learner),
		aloudDue(learner, cookies)
	]);
	const { left } = queue;
	const { unit, ...where } = path ?? { unit: null, shown: [], begun: [] };
	const greeting = await getGreeting(courseId, unit?.id ?? null);
	return {
		learning: learner.learning,
		level: learner.level,
		explainedIn: explainedIn(learner).code,
		character: learner.teacherStyle,
		isConnected,
		/** Who has to connect Claude, unless it is this very person. */
		owner: owner && owner.id !== userId ? owner.name : null,
		job,
		greeting,
		/** The first idea is the unit. */
		ideas: opening?.ideas.slice(unit ? 1 : 0) ?? [],
		failure: lastFailure(key),
		toReview: left.new + left.learning + left.review,
		unfinished,
		aloud,
		unit: unit ? await describe(learner, { ...where, unit }, unfinished) : null,
		/** Offered once everything of their level is over. */
		nextLevel: path && !unit ? nextLevel(learner.level) : null
	};
};

export const actions: Actions = {
	/** An answer to the teacher. */
	start: async ({ request, locals }) => {
		const learner = await requireLearner(locals);
		const { text, failure } = await readMessage(request, learner.userId);
		if (failure) return failure;
		redirect(303, `/lessons/${await answerGreeting(learner, text)}`);
	},

	retry: async ({ locals }) => {
		const { userId, courseId } = await requireLearner(locals);
		if (!claudeLimit.hit(userId)) return fail(429, { text: '', error: TOO_MANY_REQUESTS });
		startOpening(courseId);
	}
};
