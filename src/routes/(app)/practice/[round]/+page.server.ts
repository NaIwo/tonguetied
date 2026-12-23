import { error, fail, redirect } from '@sveltejs/kit';
import { readAnswer } from '#lib/exercises/check.ts';
import { ClaudeError, explainFailure } from '#lib/server/claude.ts';
import { currentJob, lastFailure, onlyOnce } from '#lib/server/jobs.ts';
import { explainedIn } from '#lib/server/learner.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import {
	answerExercise,
	findRound,
	giveHint,
	hasExercise,
	readRound,
	repeatRound,
	roundJob,
	titleOf,
	type Round
} from '#lib/server/practice/rounds.ts';
import { beginRound, judgeAnswer, startRound } from '#lib/server/practice/writer.ts';
import { answerOf } from '#lib/server/practice/written.ts';
import { readForm } from '#lib/server/request.ts';
import { requireLearner } from '#lib/server/user.ts';
import { nextStep } from '#lib/server/ways.ts';
import { findSaved } from '#lib/server/words/store.ts';
import { saveFound } from '#lib/server/words/writer.ts';
import { field, textError } from '#lib/validation.ts';
import { TERM_MAX } from '#lib/words.ts';
import type { Actions, PageServerLoad } from './$types';

async function requireRound(locals: App.Locals, id: string) {
	const learner = await requireLearner(locals);
	const round = await findRound(learner.courseId, id);
	// Rounds about a clip are on the page of the clip.
	if (!round || round.clipId) error(404, 'Not Found');
	return { learner, round };
}

async function numberIn(data: FormData, round: Round) {
	const number = Number(field(data, 'number'));
	if (!Number.isInteger(number)) error(400, 'Bad Request');
	if (!(await hasExercise(round, number))) error(404, 'Not Found');
	return number;
}
const WORDS_OFFERED = 6;

export const load: PageServerLoad = async ({ locals, params }) => {
	const { learner, round } = await requireRound(locals, params.round);
	const key = roundJob(round.id);
	const job = currentJob(key);
	const exercises = await readRound(round);
	const isOver = !job && exercises.length > 0 && exercises.every(({ result }) => result);
	const words = isOver
		? exercises
				.toSorted((a, b) => Number(b.result === 'wrong') - Number(a.result === 'wrong'))
				.flatMap((one) => (one.result && one.exercise.target.word) || [])
		: [];
	const offered = [...new Set(words)].slice(0, WORDS_OFFERED);
	const saved = await findSaved(learner, offered);
	return {
		id: round.id,
		title: titleOf(round),
		mode: round.mode,
		job,
		failure: lastFailure(key),
		exercises,
		isOver,
		next: isOver ? await nextStep(learner, 'practice') : null,
		words: offered.map((term) => ({ term, isSaved: saved.has(term) })),
		languages: {
			learning: learner.learning.code,
			native: learner.native.code,
			explained: explainedIn(learner).code
		}
	};
};

export const actions: Actions = {
	answer: async ({ request, locals, params }) => {
		const { round } = await requireRound(locals, params.round);
		const data = await readForm(request);
		const answered = await numberIn(data, round);
		const answer = field(data, 'skip') ? '' : readAnswer(data);
		if (!field(data, 'skip') && !answer.trim())
			return fail(400, { answered, error: 'There is no answer yet.' });
		await answerExercise(round, answered, answer, Boolean(field(data, 'helped')));
		return { answered };
	},

	hint: async ({ request, locals, params }) => {
		const { round } = await requireRound(locals, params.round);
		await giveHint(round, await numberIn(await readForm(request), round));
	},

	/** "Mine is right too." */
	dispute: async ({ request, locals, params }) => {
		const { learner, round } = await requireRound(locals, params.round);
		const answered = await numberIn(await readForm(request), round);
		if (!claudeLimit.hit(learner.userId))
			return fail(429, { answered, error: TOO_MANY_REQUESTS });
		try {
			await judgeAnswer(learner, round, answered);
			return { answered };
		} catch (error) {
			if (!(error instanceof ClaudeError)) throw error;
			return fail(502, { answered, error: explainFailure(error) });
		}
	},

	/** Writes a round that could not be written. */
	again: async ({ locals, params }) => {
		const { learner, round } = await requireRound(locals, params.round);
		if ((await readRound(round)).length && !lastFailure(roundJob(round.id))) return;
		if (!claudeLimit.hit(learner.userId)) return fail(429, { roundError: TOO_MANY_REQUESTS });
		startRound(round);
	},

	more: async ({ locals, params }) => {
		const { learner, round } = await requireRound(locals, params.round);
		if (!claudeLimit.hit(learner.userId)) return fail(429, { roundError: TOO_MANY_REQUESTS });
		const id = await onlyOnce(`round after ${round.id}`, () => beginRound(learner, round));
		redirect(303, `/practice/${id}`);
	},

	repeat: async ({ locals, params }) => {
		const { round } = await requireRound(locals, params.round);
		const id = await onlyOnce(`repeat ${round.id}`, () => repeatRound(round));
		redirect(303, `/practice/${id ?? round.id}`);
	},

	save: async ({ request, locals, params }) => {
		const { learner, round } = await requireRound(locals, params.round);
		const term = field(await readForm(request), 'term').replace(/\s+/g, ' ').trim();
		const saveError = textError(term, TERM_MAX, 'a word');
		if (saveError) return fail(400, { saveError });
		const found = (await readRound(round)).find(
			(one) => one.result && one.exercise.target.word === term
		);
		const context = found?.result ? answerOf(found.exercise) : '';
		await saveFound(learner, [{ term, context }]);
	}
};
