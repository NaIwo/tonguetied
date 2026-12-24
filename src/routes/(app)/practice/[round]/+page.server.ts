import { error, fail, redirect } from '@sveltejs/kit';
import { readAnswer } from '#lib/exercises/check.ts';
import { offIn } from '#lib/exercises/aloud.ts';
import { ClaudeError, explainFailure } from '#lib/server/claude.ts';
import { canJudge } from '#lib/server/ear/judge.ts';
import { currentJob, onlyOnce } from '#lib/server/jobs.ts';
import { explainedIn, trustWords } from '#lib/server/learner.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import {
	answerExercise,
	deleteRound,
	dropAloud,
	findDisputed,
	findRound,
	giveHint,
	hasExercise,
	readRound,
	repeatRound,
	roundJob,
	settleDispute,
	titleOf,
	type Round,
	type Shown
} from '#lib/server/practice/rounds.ts';
import { beginRound, judgeAnswer, startRound } from '#lib/server/practice/writer.ts';
import { answerOf } from '#lib/server/practice/written.ts';
import { beQuiet, isQuiet } from '#lib/server/quiet.ts';
import { readForm } from '#lib/server/request.ts';
import { requireLearner } from '#lib/server/user.ts';
import { getPracticeSettings } from '#lib/server/users.ts';
import { taughtIn } from '#lib/server/learn/taught.ts';
import { nextStep } from '#lib/server/ways.ts';
import { failureOf, findWork, watchWork } from '#lib/server/works.ts';
import { findSaved } from '#lib/server/words/store.ts';
import { saveFound } from '#lib/server/words/writer.ts';
import { field, textError } from '#lib/validation.ts';
import { TERM_MAX } from '#lib/words.ts';
import type { Actions, PageServerLoad } from './$types';

async function requireRound(locals: App.Locals, id: string) {
	const learner = await requireLearner(locals);
	const round = await findRound(learner.courseId, id);
	// Rounds about a clip are on the page of the clip.
	if (!round || round.clipId || round.guideId) error(404, 'Not Found');
	return { learner, round };
}

async function numberIn(data: FormData, round: Round) {
	const number = Number(field(data, 'number'));
	if (!Number.isInteger(number)) error(400, 'Bad Request');
	if (!(await hasExercise(round, number))) error(404, 'Not Found');
	return number;
}
const WORDS_OFFERED = 6;

/** The rules of which an exercise went wrong, and then once more, each by the number of its first. */
function stuckIn(exercises: Shown[]) {
	const wrong = exercises.flatMap(({ number, result, isAgain, ...one }) =>
		result === 'wrong' && 'exercise' in one ? { number, isAgain, exercise: one.exercise } : []
	);
	const again = new Set(wrong.filter(({ isAgain }) => isAgain).map(({ exercise }) => answerOf(exercise)));
	const rules = new Map<string, number>();
	for (const { number, isAgain, exercise } of wrong) {
		const { name } = exercise.target;
		// A word of a card is no rule to talk about.
		if (isAgain || exercise.fromCard || !name || rules.has(name)) continue;
		if (again.has(answerOf(exercise))) rules.set(name, number);
	}
	return Object.fromEntries([...rules].map(([name, number]) => [number, name]));
}

export const load: PageServerLoad = async ({ locals, params }) => {
	const { learner, round } = await requireRound(locals, params.round);
	// Before the exercises: a job that ends in between would otherwise leave them unseen.
	const job = currentJob(roundJob(round.id));
	const { learning, userId } = learner;
	let exercises = await readRound(round);
	// Nobody listens any more.
	const isWaiting = exercises.some((one) => !one.result && one.asked.kind === 'aloud');
	if (isWaiting && !(await canJudge(userId, learning.code))) {
		if (!(await dropAloud(round))) redirect(303, '/practice');
		exercises = await readRound(round);
	}
	const { making, failure } = await watchWork('round', round.id, exercises.length > 0);
	const isOver = !job && exercises.length > 0 && exercises.every(({ result }) => result);
	const words = isOver
		? exercises
				.toSorted((a, b) => Number(b.result === 'wrong') - Number(a.result === 'wrong'))
				.flatMap((one) => (one.result && one.exercise.target.word) || [])
		: [];
	const offered = [...new Set(words)].slice(0, WORDS_OFFERED);
	const [saved, settings] = await Promise.all([findSaved(learner, offered), getPracticeSettings(userId)]);
	return {
		id: round.id,
		title: titleOf(round),
		mode: round.mode,
		job,
		making,
		failure,
		length: round.length,
		/** Where they were shown what this is about. */
		lesson: round.unit && (await taughtIn(round.courseId, round.unit)) ? `/learn/${round.unit}` : undefined,
		exercises,
		isOver,
		next: isOver ? await nextStep(learner, 'practice', round.unit) : null,
		stuck: isOver ? stuckIn(exercises) : {},
		/** How many exercises another round would have. Of what there is to say, nobody knows. */
		more: round.kind === 'aloud' ? null : settings.roundLength,
		words: offered.map((term) => ({ term, isSaved: saved.has(term) })),
		languages: {
			learning: learning.code,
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

	/** "Can't talk now." */
	later: async ({ locals, params, cookies, url }) => {
		const { round } = await requireRound(locals, params.round);
		beQuiet(cookies, url);
		if (!(await dropAloud(round))) redirect(303, '/practice');
	},

	/** "Mine is right too." */
	dispute: async ({ request, locals, params }) => {
		const { learner, round } = await requireRound(locals, params.round);
		const answered = await numberIn(await readForm(request), round);
		const disputed = await findDisputed(round, answered);
		// Only they can know.
		if (disputed?.exercise.kind === 'aloud') {
			const { text } = disputed.exercise;
			const off = offIn(text, disputed.answer) ?? [];
			await trustWords(learner.courseId, off.map(({ start, end }) => text.slice(start, end)));
			await settleDispute(round, answered, { isRight: true, why: '' });
			return { answered };
		}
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
		if (round.kind === 'aloud') redirect(303, '/practice');
		const failure = failureOf('round', round.id, await findWork('round', round.id));
		if ((await readRound(round)).length && !failure) return;
		if (!claudeLimit.hit(learner.userId)) return fail(429, { error: TOO_MANY_REQUESTS });
		startRound(round);
	},

	more: async ({ locals, params, cookies }) => {
		const { learner, round } = await requireRound(locals, params.round);
		if (round.kind !== 'aloud' && !claudeLimit.hit(learner.userId))
			return fail(429, { roundError: TOO_MANY_REQUESTS });
		const { about, kind, mode, unit } = round;
		const id = await onlyOnce(`round after ${round.id}`, () =>
			beginRound(learner, { about, kind, mode, unit: unit ?? undefined, isQuiet: isQuiet(cookies) })
		);
		if (!id) return fail(400, { roundError: 'There is nothing to say.' });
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
	},

	delete: async ({ locals, params }) => {
		const { round } = await requireRound(locals, params.round);
		await deleteRound(round);
		redirect(303, '/practice');
	}
};
