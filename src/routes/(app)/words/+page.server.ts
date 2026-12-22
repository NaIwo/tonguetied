import { fail } from '@sveltejs/kit';
import { clockFor } from '#lib/server/day.ts';
import { currentJob, lastFailure } from '#lib/server/jobs.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { readForm } from '#lib/server/request.ts';
import { requireLearner } from '#lib/server/user.ts';
import { getLimits, getQueue } from '#lib/server/words/reviews.ts';
import {
	deleteWords,
	listDecks,
	listSaved,
	listTopics,
	listWords,
	makeCards,
	setKnown,
	setSuspended,
	setTopic
} from '#lib/server/words/store.ts';
import { completionJob, ensureCompletion, startCompletion } from '#lib/server/words/writer.ts';
import { field } from '#lib/validation.ts';
import { browse, countLevels, DIRECTIONS, readQuery, TOPIC_MAX } from '#lib/words.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url, cookies }) => {
	const learner = await requireLearner(locals);
	const { courseId, userId } = learner;
	const clock = clockFor(cookies);
	await ensureCompletion(learner);
	const job = currentJob(completionJob(courseId));
	const [words, topics, decks, limits] = await Promise.all([
		listWords(courseId),
		listTopics(courseId),
		listDecks(courseId),
		getLimits(userId)
	]);
	const { left, nextAt } = await getQueue(courseId, limits, clock);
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
		left,
		nextAt,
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

const directionsOf = async (userId: string) => {
	const { cardDirection } = await getLimits(userId);
	return cardDirection ? [cardDirection] : DIRECTIONS;
};

export const actions: Actions = {
	cards: withWords(async (courseId, ids, userId) =>
		makeCards(courseId, ids, await directionsOf(userId))
	),
	allCards: withWords(async (courseId, _, userId) =>
		makeCards(courseId, await listSaved(courseId), await directionsOf(userId))
	),
	known: withWords((courseId, ids) => setKnown(courseId, ids, true)),
	unknown: withWords((courseId, ids) => setKnown(courseId, ids, false)),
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
