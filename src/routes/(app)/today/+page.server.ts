import { fail, redirect } from '@sveltejs/kit';
import { nextLevel } from '#lib/levels.ts';
import { chapterOf } from '#lib/path.ts';
import { endingOf } from '#lib/phrases.ts';
import { getConnection } from '#lib/server/claude-login.ts';
import { clockFor } from '#lib/server/day.ts';
import { currentJob, lastFailure } from '#lib/server/jobs.ts';
import { explainedIn } from '#lib/server/learner.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { ensureNotes } from '#lib/server/meanwhile.ts';
import { getPath } from '#lib/server/path.ts';
import { aloudDue } from '#lib/server/practice/aloud.ts';
import { countCanDos, countWords } from '#lib/server/progress.ts';
import { stopsOf } from '#lib/server/road.ts';
import { findLesson, getGreeting, getOpening, listMessages } from '#lib/server/teacher/lessons.ts';
import { WAIT } from '#lib/server/teacher/talk.ts';
import {
	answerGreeting,
	ensureOpening,
	findOpenLesson,
	openingJob,
	sendMessage,
	startOpening
} from '#lib/server/teacher/teacher.ts';
import { listUnfinished } from '#lib/server/today.ts';
import { readMessage } from '#lib/server/request.ts';
import { requireLearner } from '#lib/server/user.ts';
import { getOwner } from '#lib/server/users.ts';
import { nextIn } from '#lib/server/ways.ts';
import { getLimits, getQueue, SET } from '#lib/server/words/reviews.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, cookies }) => {
	const learner = await requireLearner(locals);
	const { courseId, userId, followPath } = learner;
	const key = openingJob(courseId);
	const { state } = await getConnection();
	const isConnected = state !== 'signed-out';
	if (state === 'connected') await Promise.all([ensureOpening(learner), ensureNotes(learner)]);
	const job = currentJob(key);
	const path = followPath ? await getPath(learner) : null;
	const [opening, queue, owner, unfinished, aloud, words] = await Promise.all([
		getOpening(courseId),
		getLimits(userId).then((limits) => getQueue(courseId, limits, clockFor(cookies))),
		isConnected ? null : getOwner(),
		listUnfinished(learner, (unit) => path?.states.has(unit) ?? false),
		aloudDue(learner, cookies),
		countWords(courseId)
	]);
	const { left } = queue;
	const unit = path?.unit ?? null;
	const chapter = unit && chapterOf(unit);
	const stops = path && chapter ? stopsOf(path, learner, chapter.units) : [];
	// What they are in the middle of is above it already.
	const begun = unfinished.filter((one) => one.unit === unit?.id).map(({ way }) => way);
	const [greeting, open, next] = await Promise.all([
		getGreeting(courseId, unit?.id ?? null),
		unit && findOpenLesson(courseId, unit.id),
		unit && nextIn(courseId, unit.id, begun)
	]);
	const lastSaid = open && (await listMessages(open.id)).at(-1);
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
		/** The lesson of the unit, if they are in the middle of it: what is written here goes on with it. */
		open: open && {
			...{ id: open.id, title: open.title },
			question: lastSaid?.author === 'teacher' ? endingOf(lastSaid.text) : ''
		},
		/** The first idea is the unit. */
		ideas: opening?.ideas.slice(unit ? 1 : 0) ?? [],
		failure: lastFailure(key),
		toReview: left.new + left.learning + left.review,
		hasReviewed: queue.done >= SET,
		unfinished,
		// They are in the middle of it.
		aloud: unfinished.some(({ isAloud }) => isAloud) ? null : aloud,
		unit: unit &&
			next && {
				...{ id: unit.id, title: unit.title, ...next },
				/** Only when it is not the level of the course, which is above it already. */
				level: unit.level === learner.level ? null : unit.level,
				can: stops.find(({ id }) => id === unit.id)?.can ?? []
			},
		/** The chapter of the path they are in. */
		chapter: chapter && {
			title: chapter.title,
			stops: stops.map(({ id, title, state, isReview }) => ({ id, title, state, isReview }))
		},
		numbers: {
			words: words.levels.known,
			can: path && countCanDos(path, learner.level).find(({ level }) => level === learner.level)
		},
		/** Offered once everything of their level is over. */
		nextLevel: path && !unit ? nextLevel(learner.level) : null
	};
};

export const actions: Actions = {
	/** An answer to the teacher, in the lesson `lesson` or for a new one. */
	start: async ({ request, locals, url }) => {
		const learner = await requireLearner(locals);
		const { text, failure } = await readMessage(request, learner.userId);
		if (failure) return failure;
		const open = await findLesson(learner.userId, url.searchParams.get('lesson') ?? '');
		if (open) {
			if (!(await sendMessage(open.id, text))) return fail(409, { text, error: WAIT });
			redirect(303, `/lessons/${open.id}`);
		}
		redirect(303, `/lessons/${await answerGreeting(learner, text)}`);
	},

	retry: async ({ locals }) => {
		const { userId, courseId } = await requireLearner(locals);
		if (!claudeLimit.hit(userId)) return fail(429, { text: '', error: TOO_MANY_REQUESTS });
		startOpening(courseId);
	}
};
