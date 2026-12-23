import { error, fail, redirect } from '@sveltejs/kit';
import { nextLevel } from '#lib/levels.ts';
import { findUnit, toLearner, unitsOf, type Unit } from '#lib/path.ts';
import { getConnection } from '#lib/server/claude-login.ts';
import { clockFor } from '#lib/server/day.ts';
import { currentJob, lastFailure } from '#lib/server/jobs.ts';
import { explainedIn, type Learner } from '#lib/server/learner.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { getPath } from '#lib/server/path.ts';
import { listTexts } from '#lib/server/reading/store.ts';
import { readForm, readMessage } from '#lib/server/request.ts';
import { createLesson, getOpening, listLessons } from '#lib/server/teacher/lessons.ts';
import {
	beginLesson,
	ensureOpening,
	listOpenLessons,
	openingJob,
	sendMessage,
	startOpening
} from '#lib/server/teacher/teacher.ts';
import { requireLearner } from '#lib/server/user.ts';
import { getOwner } from '#lib/server/users.ts';
import { nextIn } from '#lib/server/ways.ts';
import { getLimits, getQueue } from '#lib/server/words/reviews.ts';
import { listWords } from '#lib/server/words/store.ts';
import { field } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

/** The unit they are on, and what to do in it. */
async function describe({ courseId, level }: Learner, unit: Unit, shown: number[]) {
	const units = unitsOf(unit.level);
	return {
		id: unit.id,
		title: unit.title,
		/** Only when it is not the level of the course, which is above it already. */
		level: unit.level === level ? null : unit.level,
		place: units.indexOf(unit) + 1,
		of: units.length,
		can: unit.can.map((text, index) => ({ text: toLearner(text), isShown: shown.includes(index) })),
		...(await nextIn(courseId, unit.id))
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
	const [opening, lessons, texts, words, queue, path, owner, open] = await Promise.all([
		getOpening(courseId),
		listLessons(courseId),
		listTexts(courseId),
		listWords(courseId),
		getLimits(userId).then((limits) => getQueue(courseId, limits, clockFor(cookies))),
		followPath ? getPath(learner) : null,
		isConnected ? null : getOwner(),
		listOpenLessons(courseId)
	]);
	const { left } = queue;
	const unit = path?.unit ? await describe(learner, path.unit, path.shown) : null;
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
		/** Offered once everything of their level is over. */
		nextLevel: path && !path.unit ? nextLevel(learner.level) : null,
		/** To go on with. The unit has its own way back into its lesson. */
		lesson: open.find(({ id, isAnswered }) => isAnswered && id !== unit?.openLesson) ?? null,
		hasLessons: lessons.length > 0,
		text: texts.find(({ title }) => title) ?? null,
		words: words.length,
		toReview: left.new + left.learning + left.review
	};
};

export const actions: Actions = {
	start: async ({ request, locals }) => {
		const learner = await requireLearner(locals);
		const { userId, courseId } = learner;
		const { text, failure } = await readMessage(request, userId);
		if (failure) return failure;
		const { id } = await createLesson(courseId);
		await sendMessage(id, text);
		redirect(303, `/lessons/${id}`);
	},

	/** The lesson of a unit, in which the teacher speaks first. */
	begin: async ({ request, locals }) => {
		const learner = await requireLearner(locals);
		const unit = findUnit(field(await readForm(request), 'unit'));
		if (!unit) error(400, 'There is no such unit.');
		redirect(303, `/lessons/${await beginLesson(learner, unit)}`);
	},

	retry: async ({ locals }) => {
		const { userId, courseId } = await requireLearner(locals);
		if (!claudeLimit.hit(userId)) return fail(429, { text: '', error: TOO_MANY_REQUESTS });
		startOpening(courseId);
	}
};
