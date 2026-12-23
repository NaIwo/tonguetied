import { fail, redirect } from '@sveltejs/kit';
import { clockFor } from '#lib/server/day.ts';
import { currentJob, lastFailure } from '#lib/server/jobs.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { readForm } from '#lib/server/request.ts';
import { requireLearner } from '#lib/server/user.ts';
import { nextStep } from '#lib/server/ways.ts';
import {
	answerCard,
	comingDays,
	getLimits,
	getQueue,
	hasCards,
	lastAnswer,
	SET,
	undo
} from '#lib/server/words/reviews.ts';
import { answers, luckOf } from '#lib/server/words/schedule.ts';
import { setKnown, setSuspended } from '#lib/server/words/store.ts';
import { completionJob, ensureCompletion, startCompletion } from '#lib/server/words/writer.ts';
import { field } from '#lib/validation.ts';
import { formatInterval, isRating, RATINGS, type Rating } from '#lib/words.ts';
import type { Actions, PageServerLoad } from './$types';

/** How many new cards over the daily limit the learner has asked for. */
const extraIn = (url: URL) =>
	Math.max(0, Math.min(1000, Math.floor(Number(url.searchParams.get('extra'))) || 0));

/** After how many cards of today they stop, so that a pile of them has an end. */
const untilIn = (url: URL) => Math.max(0, Math.floor(Number(url.searchParams.get('until'))) || 0);

export const load: PageServerLoad = async ({ locals, cookies, url }) => {
	const learner = await requireLearner(locals);
	const { courseId, userId } = learner;
	const clock = clockFor(cookies);
	await ensureCompletion(learner);
	const job = currentJob(completionJob(courseId));
	const limits = await getLimits(userId);
	const extra = extraIn(url);
	const until = untilIn(url);
	const first = url.searchParams.get('card');
	const { card, word, unwritten, done, ...queue } = await getQueue(courseId, limits, clock, {
		extra,
		until: until || Infinity,
		first: first ?? ''
	});
	// Counted from where they are when they come in, and anew after midnight or when they have taken
	// back an answer from before that.
	if (card && (!until || until > done + SET))
		redirect(303, reviewUrl(url, { until: done + SET, card: first }));
	const last = await lastAnswer(courseId, clock);
	const after =
		card && answers(card, clock, limits.retention / 100, luckOf(card.id, card.reps));
	return {
		...queue,
		/** Nothing else is left to ask until the rest has its meanings. */
		isWaiting: !card && !queue.isEnough && unwritten > 0,
		job,
		failure: lastFailure(completionJob(courseId)) ?? (job ? null : TOO_MANY_REQUESTS),
		extra,
		/** What the address says, for what they do here. */
		query: queryOf(url),
		more: Math.min(SET, queue.left.new + queue.left.review),
		design: limits.cardDesign,
		lang: learner.learning.code,
		native: learner.native.code,
		canUndo: Boolean(last),
		/** Without JavaScript the answer is a page of its own. */
		revealed: Boolean(card) && url.searchParams.get('answer') === card?.id,
		card: card && word && {
			id: card.id,
			reps: card.reps,
			direction: card.direction,
			state: card.state,
			word: {
				id: word.id,
				term: word.term,
				meaning: word.meaning,
				example: word.example,
				exampleMeaning: word.exampleMeaning,
				note: word.note
			}
		},
		buttons: RATINGS.map(({ rating, name }) => {
			const next = after?.[rating];
			if (!next) return { rating, name, next: '' };
			const wait =
				next.state === 'review'
					? next.interval * 24 * 60 * 60_000
					: next.due.getTime() - clock.now.getTime();
			return { rating, name, next: formatInterval(wait) };
		}),
		next: card ? null : await nextStep(learner),
		coming: card || queue.isEnough ? null : await comingDays(courseId, clock),
		hasCards: Boolean(card) || (await hasCards(courseId))
	};
};

const readAnswer = (data: FormData) => ({
	card: field(data, 'card'),
	reps: Number(field(data, 'reps')),
	rating: Number(field(data, 'rating')),
	took: Number(field(data, 'took'))
});

export const actions: Actions = {
	answer: async ({ request, locals, cookies, url }) => {
		const { courseId, userId } = await requireLearner(locals);
		const { rating, ...answer } = readAnswer(await readForm(request));
		if (!isRating(rating)) return fail(400);
		const { retention } = await getLimits(userId);
		await answerCard(courseId, { ...answer, rating: rating as Rating }, retention, clockFor(cookies));
		redirect(303, reviewUrl(url));
	},

	complete: async ({ locals }) => {
		const { courseId, userId } = await requireLearner(locals);
		if (claudeLimit.hit(userId)) startCompletion(courseId);
	},

	undo: async ({ locals, cookies, url }) => {
		const { courseId } = await requireLearner(locals);
		redirect(303, reviewUrl(url, { card: await undo(courseId, clockFor(cookies)) }));
	},

	/** Takes the word of the card out: because it is known, or for later. */
	known: async ({ request, locals, url }) => {
		const { courseId } = await requireLearner(locals);
		await setKnown(courseId, [field(await readForm(request), 'word')], true);
		redirect(303, reviewUrl(url));
	},
	pause: async ({ request, locals, url }) => {
		const { courseId } = await requireLearner(locals);
		await setSuspended(courseId, [field(await readForm(request), 'word')], true);
		redirect(303, reviewUrl(url));
	}
};

function queryOf(url: URL, { until = untilIn(url), card = null as string | null } = {}) {
	const params = new URLSearchParams();
	const extra = extraIn(url);
	if (until) params.set('until', String(until));
	if (extra) params.set('extra', String(extra));
	if (card) params.set('card', card);
	return String(params);
}

function reviewUrl(url: URL, change?: Parameters<typeof queryOf>[1]) {
	const query = queryOf(url, change);
	return `/words/review${query && `?${query}`}`;
}
