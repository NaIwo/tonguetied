import { fail } from '@sveltejs/kit';
import { CARD_DESIGN_NAMES } from '#lib/card-designs.ts';
import { clockFor } from '#lib/server/day.ts';
import { currentJob, lastFailure } from '#lib/server/jobs.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { unitFor } from '#lib/server/path.ts';
import { readForm } from '#lib/server/request.ts';
import { offerWords } from '#lib/server/today.ts';
import { requireLearner } from '#lib/server/user.ts';
import { comingDays, directionsOf, getLimits, getQueue } from '#lib/server/words/reviews.ts';
import {
	deleteWords,
	learn,
	listDecks,
	listTopics,
	listWords,
	setKnown,
	setSuspended,
	setTopic
} from '#lib/server/words/store.ts';
import { completionJob, ensureCompletion, getProposal, startCompletion } from '#lib/server/words/writer.ts';
import { field } from '#lib/validation.ts';
import { browse, countLevels, readQuery, TOPIC_MAX } from '#lib/words.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url, cookies }) => {
	const learner = await requireLearner(locals);
	const { courseId, userId } = learner;
	const clock = clockFor(cookies);
	await ensureCompletion(learner);
	const job = currentJob(completionJob(courseId));
	const [{ proposal }, words, topics, decks, limits] = await Promise.all([
		getProposal(courseId),
		listWords(courseId),
		listTopics(courseId),
		listDecks(courseId),
		getLimits(userId)
	]);
	const [{ left }, unit] = await Promise.all([getQueue(courseId, limits, clock), unitFor(learner)]);
	const due = left.new + left.learning + left.review;
	const query = readQuery(url.searchParams);
	return {
		learning: learner.learning,
		native: learner.native.code,
		query,
		...browse(words, query, clock.startOfDay(1), learner.learning.code),
		all: words.length,
		levels: countLevels(words),
		topics,
		decks: decks.map(({ name }) => name),
		due: due ? await offerWords(courseId, { words: due, fresh: left.new }) : null,
		/** Whether any come tomorrow, for those who have none today. */
		isMoreTomorrow: due ? false : Boolean((await comingDays(courseId, clock, 1))[0]),
		topic: unit && { id: unit.id, title: unit.title },
		/** Words they have asked for and not chosen from yet. */
		waiting: proposal && proposal.words.length ? { topic: proposal.topic, count: proposal.words.length } : null,
		perDay: limits.newPerDay,
		design: CARD_DESIGN_NAMES[limits.cardDesign],
		job,
		failure: lastFailure(completionJob(courseId))
	};
};

const ids = (data: FormData) => data.getAll('word').filter((id) => typeof id === 'string');

/** An action for the words that are ticked. */
const withWords =
	(work: (courseId: string, ids: string[], userId: string, data: FormData) => Promise<unknown>) =>
	async ({ request, locals }: { request: Request; locals: App.Locals }) => {
		const { courseId, userId } = await requireLearner(locals);
		const data = await readForm(request);
		await work(courseId, ids(data), userId, data);
	};

export const actions: Actions = {
	learn: withWords(async (courseId, ids, userId) =>
		learn(courseId, ids, await directionsOf(userId))
	),
	known: withWords((courseId, ids) => setKnown(courseId, ids, true)),
	pause: withWords((courseId, ids) => setSuspended(courseId, ids, true)),
	resume: withWords((courseId, ids) => setSuspended(courseId, ids, false)),
	delete: withWords((courseId, ids) => deleteWords(courseId, ids)),
	topic: withWords(async (courseId, ids, _, data) => {
		// Empty is Enter pressed somewhere else in the list.
		const topic = field(data, 'topic').trim().slice(0, TOPIC_MAX);
		if (topic) await setTopic(courseId, ids, topic);
	}),
	complete: async ({ locals }) => {
		const { courseId, userId } = await requireLearner(locals);
		if (!claudeLimit.hit(userId)) return fail(429, { error: TOO_MANY_REQUESTS });
		startCompletion(courseId);
	}
};
