import { fail, redirect } from '@sveltejs/kit';
import { nextLevel } from '#lib/levels.ts';
import { toLearner, unitsOf, type Unit } from '#lib/path.ts';
import { getConnection } from '#lib/server/claude-login.ts';
import { clockFor } from '#lib/server/day.ts';
import { currentJob, lastFailure } from '#lib/server/jobs.ts';
import { explainedIn, type Learner } from '#lib/server/learner.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { getPath, getWork, nextWays } from '#lib/server/path.ts';
import { listTexts } from '#lib/server/reading/store.ts';
import { readMessage } from '#lib/server/request.ts';
import { createLesson, getOpening, listLessons } from '#lib/server/teacher/lessons.ts';
import {
	ensureOpening,
	openingJob,
	sendMessage,
	startOpening
} from '#lib/server/teacher/teacher.ts';
import { requireLearner } from '#lib/server/user.ts';
import { getOwner } from '#lib/server/users.ts';
import { getLimits, getQueue } from '#lib/server/words/reviews.ts';
import { listWords } from '#lib/server/words/store.ts';
import type { Actions, PageServerLoad } from './$types';

/** The unit they are on, and what to do in it, the best thing first. */
async function describe(learner: Learner, unit: Unit, shown: number[]) {
	const { done, openLesson } = await getWork(learner.courseId, unit.id);
	const units = unitsOf(unit.level);
	return {
		id: unit.id,
		title: unit.title,
		place: units.indexOf(unit) + 1,
		of: units.length,
		can: unit.can.map((text, index) => ({
			text: toLearner(text),
			isShown: shown.includes(index)
		})),
		openLesson,
		ways: openLesson
			? (['lesson', ...nextWays(done).filter((way) => way !== 'lesson')] as const)
			: nextWays(done)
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
	const [opening, lessons, texts, words, queue, path, owner] = await Promise.all([
		getOpening(courseId),
		listLessons(courseId),
		listTexts(courseId),
		listWords(courseId),
		getLimits(userId).then((limits) => getQueue(courseId, limits, clockFor(cookies))),
		followPath ? getPath(learner) : null,
		isConnected ? null : getOwner()
	]);
	const { left } = queue;
	const unit = path?.unit ? await describe(learner, path.unit, path.shown) : null;
	const [lesson] = lessons;
	return {
		learning: learner.learning,
		level: learner.level,
		explainedIn: explainedIn(learner).code,
		character: learner.teacherStyle,
		isConnected,
		/** Who has to connect Claude, unless it is this very person. */
		owner: owner && owner.id !== userId ? owner.name : null,
		job,
		opening: job ? null : opening,
		failure: lastFailure(key),
		unit,
		/** Everything of their level is over. */
		isLevelOver: Boolean(path && !path.unit),
		nextLevel: nextLevel(learner.level),
		/** To go on with. The unit has its own way back into its lesson. */
		lesson: lesson && !lesson.isFinished && lesson.id !== unit?.openLesson ? lesson : null,
		hasLessons: lessons.length > 0,
		text: texts.find(({ title }) => title) ?? null,
		words: words.length,
		toReview: left.new + left.learning + left.review
	};
};

export const actions: Actions = {
	start: async ({ request, locals }) => {
		const learner = await requireLearner(locals);
		const { userId, courseId, followPath } = learner;
		const { text, failure } = await readMessage(request, userId);
		if (failure) return failure;
		// The greeting and the first idea are about the unit, the other ideas about something else.
		const others = (await getOpening(courseId))?.ideas.slice(1) ?? [];
		const unit = followPath && !others.includes(text) ? (await getPath(learner)).unit : null;
		const { id } = await createLesson(courseId, unit?.id);
		await sendMessage(id, text);
		redirect(303, `/lessons/${id}`);
	},

	retry: async ({ locals }) => {
		const { userId, courseId } = await requireLearner(locals);
		if (!claudeLimit.hit(userId)) return fail(429, { text: '', error: TOO_MANY_REQUESTS });
		startOpening(courseId);
	}
};
