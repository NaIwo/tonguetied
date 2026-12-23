import { fail, redirect } from '@sveltejs/kit';
import { ABOUT_MAX } from '#lib/exercises/types.ts';
import { getConnection } from '#lib/server/claude-login.ts';
import { currentJob } from '#lib/server/jobs.ts';
import { explainedIn } from '#lib/server/learner.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { unitFor } from '#lib/server/path.ts';
import { readForm } from '#lib/server/request.ts';
import { dropIdea, getOpening, listLessons } from '#lib/server/teacher/lessons.ts';
import {
	beginLesson,
	ensureOpening,
	listOpenLessons,
	openingJob,
	startLesson,
	talkAbout
} from '#lib/server/teacher/teacher.ts';
import { describeTopic, readTopic } from '#lib/server/teacher/topics.ts';
import { requireLearner } from '#lib/server/user.ts';
import { field } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const learner = await requireLearner(locals);
	const { courseId } = learner;
	if ((await getConnection()).state === 'connected') await ensureOpening(learner);
	const job = currentJob(openingJob(courseId));
	const [unit, lessons, open, opening] = await Promise.all([
		unitFor(learner),
		listLessons(courseId),
		listOpenLessons(courseId),
		job ? null : getOpening(courseId)
	]);
	const answered = open.filter(({ isAnswered }) => isAnswered);
	const [last] = answered;
	return {
		open: last ? { href: `/lessons/${last.id}`, title: last.title, detail: '' } : null,
		unit: unit && {
			...{ id: unit.id, title: unit.title },
			isOpen: answered.some((one) => one.unit === unit.id)
		},
		/** Then there is nothing to begin: one lesson of a unit at a time. */
		isInUnit: Boolean(unit && last?.unit === unit.id),
		job,
		/** The first idea is the unit, which has a button of its own. */
		ideas: opening?.ideas.slice(unit ? 1 : 0) ?? [],
		earlier: lessons
			.filter(({ id }) => id !== last?.id)
			.map(({ id, title, unit, usedAt }) => ({ id, title, about: unit, at: usedAt })),
		explainedIn: explainedIn(learner).code
	};
};

export const actions: Actions = {
	/**
	 * The lesson of a unit, in which the teacher speaks first, or one about anything else: `about` or
	 * `idea` in their words, or `topic`, which is something they have finished. With `aloud` in the address, they talk.
	 */
	start: async ({ request, locals, url }) => {
		const learner = await requireLearner(locals);
		const { courseId, userId } = learner;
		const data = await readForm(request);
		const isAloud = url.searchParams.has('aloud');
		const open = (id: string) => redirect(303, `/lessons/${id}${isAloud ? '?aloud' : ''}`);
		const topic = readTopic(field(data, 'topic'));
		if (topic && (await describeTopic(learner, topic))) open(await talkAbout(learner, topic));
		const asked = field(data, 'unit');
		const idea = field(data, 'idea');
		const about = asked ? '' : (idea || field(data, 'about')).replace(/\s+/g, ' ').trim();
		if (!about) open(await beginLesson(learner, await unitFor(learner, asked), isAloud));
		if ([...about].length > ABOUT_MAX)
			return fail(400, { about, aboutError: `Use at most ${ABOUT_MAX} characters.` });
		if (!claudeLimit.hit(userId)) return fail(429, { about, error: TOO_MANY_REQUESTS });
		const id = await startLesson(courseId, about, isAloud ? { isAloud } : undefined);
		if (idea) await dropIdea(courseId, idea);
		open(id);
	}
};
