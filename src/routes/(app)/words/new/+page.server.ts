import { fail, redirect } from '@sveltejs/kit';
import { findUnit } from '#lib/path.ts';
import { currentJob, lastFailure } from '#lib/server/jobs.ts';
import { explainedIn } from '#lib/server/learner.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { readForm } from '#lib/server/request.ts';
import { requireLearner } from '#lib/server/user.ts';
import { getLimits } from '#lib/server/words/reviews.ts';
import { addWords } from '#lib/server/words/store.ts';
import {
	acceptProposal,
	ensureTopics,
	getProposal,
	proposalJob,
	saveProposal,
	startCompletion,
	startProposal,
	topicsJob
} from '#lib/server/words/writer.ts';
import { field, textError } from '#lib/validation.ts';
import { BATCH_MAX, DIRECTIONS, TERM_MAX, TOPIC_REQUEST_MAX } from '#lib/words.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const learner = await requireLearner(locals);
	const { courseId } = learner;
	const job = currentJob(proposalJob(courseId));
	const { proposal } = await getProposal(courseId);
	if (!job && !proposal) await ensureTopics(learner);
	const unit = findUnit(url.searchParams.get('unit'));
	return {
		/** The topic to begin with. */
		unit: unit && { id: unit.id, title: unit.title },
		learning: learner.learning,
		native: learner.native.code,
		explainedIn: explainedIn(learner).code,
		job,
		failure: lastFailure(proposalJob(courseId)),
		proposal: job ? null : proposal,
		topicsJob: currentJob(topicsJob(courseId)),
		topics: (await getProposal(courseId)).topics
	};
};

const LINES_MAX = 100;

export const actions: Actions = {
	propose: async ({ request, locals }) => {
		const { courseId, userId } = await requireLearner(locals);
		const data = await readForm(request);
		const topic = (field(data, 'idea') || field(data, 'topic')).replace(/\s+/g, ' ').trim();
		const given = field(data, 'other') || field(data, 'count');
		const wanted = Math.round(Number(given));
		const count = wanted >= 1 && wanted <= BATCH_MAX ? wanted : 0;
		const topicError = textError(topic, TOPIC_REQUEST_MAX, 'a topic');
		const countError = count ? undefined : `Pick a number from 1 to ${BATCH_MAX}.`;
		if (topicError || countError)
			return fail(400, { topic, count: given, topicError, countError });
		if (!claudeLimit.hit(userId))
			return fail(429, { topic, count: String(count), topicError: TOO_MANY_REQUESTS });
		// Another topic is not about the unit any more.
		const unit = findUnit(field(data, 'unit'));
		startProposal(courseId, topic, count, topic === unit?.title ? unit : null);
	},

	accept: async ({ request, locals }) => {
		const learner = await requireLearner(locals);
		const data = await readForm(request);
		const { cardDirection } = await getLimits(learner.userId);
		const choices = Array.from({ length: BATCH_MAX }, (_, index) => {
			const choice = field(data, `word${index}`);
			return choice === 'learn' || choice === 'know' ? choice : 'skip';
		});
		const added = await acceptProposal(
			learner,
			field(data, 'proposal'),
			choices,
			cardDirection ? [cardDirection] : DIRECTIONS
		);
		if (added === null) return fail(409, { outdated: true });
		redirect(303, added ? '/words/review' : '/words');
	},

	discard: async ({ locals }) => {
		await saveProposal((await requireLearner(locals)).courseId, null);
	},

	own: async ({ request, locals }) => {
		const learner = await requireLearner(locals);
		const text = field(await readForm(request), 'own').slice(0, 20_000);
		const lines = text.split('\n').filter((line) => line.trim());
		if (!lines.length) return fail(400, { own: text, ownError: 'Enter a word.' });
		if (lines.length > LINES_MAX)
			return fail(400, { own: text, ownError: `At most ${LINES_MAX} lines at once.` });
		if (!claudeLimit.hit(learner.userId))
			return fail(429, { own: text, ownError: TOO_MANY_REQUESTS });
		// "la mesa = stół", also as copied from a list or a table.
		const drafts = lines.map((line) => {
			const [term = '', ...meaning] = line.split(/\s*[=\t]\s*|\s+[–—-]\s+/);
			return { term: term.slice(0, TERM_MAX), meaning: meaning.join(', '), draft: true };
		});
		await addWords(learner, drafts);
		startCompletion(learner.courseId);
		redirect(303, '/words?group=added');
	}
};
