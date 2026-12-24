import { fail, redirect } from '@sveltejs/kit';
import { currentJob, lastFailure } from '#lib/server/jobs.ts';
import { explainedIn } from '#lib/server/learner.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { unitFor } from '#lib/server/path.ts';
import { readForm } from '#lib/server/request.ts';
import { requireLearner } from '#lib/server/user.ts';
import { directionsOf } from '#lib/server/words/reviews.ts';
import {
	acceptProposal,
	ensureTopics,
	getProposal,
	proposalJob,
	saveProposal,
	startProposal,
	topicsJob
} from '#lib/server/words/writer.ts';
import { field, textError } from '#lib/validation.ts';
import { BATCH_MAX, TOPIC_REQUEST_MAX } from '#lib/words.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const learner = await requireLearner(locals);
	const { courseId } = learner;
	const job = currentJob(proposalJob(courseId));
	const { proposal } = await getProposal(courseId);
	if (!job && !proposal) await ensureTopics(learner);
	const unit = await unitFor(learner);
	return {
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

export const actions: Actions = {
	start: async ({ request, locals }) => {
		const learner = await requireLearner(locals);
		const { courseId, userId } = learner;
		const data = await readForm(request);
		const asked = field(data, 'unit');
		const given = asked ? '' : field(data, 'about').replace(/\s+/g, ' ').trim();
		const own = await unitFor(learner, asked);
		// The field has the name of their topic in it, until they write something else.
		const unit = given && given !== own?.title ? null : own;
		const about = unit?.title ?? given;
		const wanted = field(data, 'count') || '20';
		const number = Math.round(Number(wanted));
		const count = number >= 1 && number <= BATCH_MAX ? number : 0;
		const sent = { about, count: wanted };
		const aboutError = textError(about, TOPIC_REQUEST_MAX, 'a topic');
		const countError = count ? undefined : `Pick a number from 1 to ${BATCH_MAX}.`;
		if (aboutError || countError) return fail(400, { ...sent, aboutError, countError });
		if (!claudeLimit.hit(userId)) return fail(429, { ...sent, error: TOO_MANY_REQUESTS });
		startProposal(courseId, about, count, unit);
		redirect(303, '/words/new');
	},

	accept: async ({ request, locals }) => {
		const learner = await requireLearner(locals);
		const data = await readForm(request);
		const choices = Array.from({ length: BATCH_MAX }, (_, index) => {
			const choice = field(data, `word${index}`);
			return choice === 'learn' || choice === 'know' ? choice : 'skip';
		});
		const added = await acceptProposal(
			learner,
			field(data, 'proposal'),
			choices,
			await directionsOf(learner.userId)
		);
		if (added === null) return fail(409, { outdated: true });
		redirect(303, added ? '/words/review' : '/words');
	},

	discard: async ({ locals }) => {
		await saveProposal((await requireLearner(locals)).courseId, null);
	}
};
