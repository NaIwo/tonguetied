import { error, fail, redirect } from '@sveltejs/kit';
import { readAnswer } from '#lib/exercises/check.ts';
import { phrasesOf, shareOf } from '#lib/learn.ts';
import { findUnit, toLearner } from '#lib/path.ts';
import { ClaudeError, explainFailure } from '#lib/server/claude.ts';
import { currentJob } from '#lib/server/jobs.ts';
import { explainedIn } from '#lib/server/learner.ts';
import {
	findGuide,
	guideJob,
	passPart,
	placeOfGuide,
	repeatGuide,
	roundOfGuide,
	settleGuide
} from '#lib/server/learn/store.ts';
import { askForGuide } from '#lib/server/learn/writer.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { answerExercise, giveHint, hasExercise, readRound } from '#lib/server/practice/rounds.ts';
import { judgeAnswer } from '#lib/server/practice/writer.ts';
import { readForm } from '#lib/server/request.ts';
import { requireLearner } from '#lib/server/user.ts';
import { getDone, nextStep } from '#lib/server/ways.ts';
import { watchWork } from '#lib/server/works.ts';
import { directionsOf } from '#lib/server/words/reviews.ts';
import { addWords, findSaved } from '#lib/server/words/store.ts';
import { field } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

function requireUnit(id: string) {
	const unit = findUnit(id);
	if (!unit) error(404, 'Not Found');
	return unit;
}

async function requireGuide(locals: App.Locals, id: string) {
	const learner = await requireLearner(locals);
	const unit = requireUnit(id);
	const guide = await findGuide(learner.courseId, unit.id);
	if (!guide) error(404, 'Not Found');
	return { learner, unit, guide };
}

export const load: PageServerLoad = async ({ locals, params, url, depends }) => {
	depends('app:begun');
	const learner = await requireLearner(locals);
	const { courseId, learning, native } = learner;
	const unit = requireUnit(params.unit);
	const found = await findGuide(courseId, unit.id);
	const about = {
		...{ unit: unit.id, title: unit.title, goal: unit.goal, can: unit.can.map(toLearner) },
		languages: { learning: learning.code, native: native.code, explained: explainedIn(learner).code }
	};
	if (!found) return { ...about, guide: null };
	// Before the parts: a job that ends in between would otherwise leave them unseen.
	const job = currentJob(guideJob(found.id));
	const guide = (await findGuide(courseId, unit.id)) ?? found;
	const { parts, seen } = guide;
	const [exercises, { making, failure }] = await Promise.all([
		readRound(await roundOfGuide(guide)),
		watchWork('guide', guide.id, parts.length > 0)
	]);
	const { asked, place } = placeOfGuide(guide, exercises);
	const isOver = place.at === 'end' && !failure;
	const phrases = phrasesOf(isOver ? parts : []);
	/** What has just been shown, once more. */
	const looksAgain = place.at === 'question' && url.searchParams.has('look');
	const [saved, done] = await Promise.all([
		findSaved(learner, phrases.map(({ text }) => text)),
		isOver ? getDone(courseId, unit.id) : null
	]);
	return {
		...about,
		guide: {
			...{ job, making, failure, place },
			/** Whether there is anything of it yet. */
			hasParts: parts.length > 0,
			/** What there is to look at now. Anything else would only give answers away. */
			part: place.at === 'part' || looksAgain ? parts[place.part] : undefined,
			exercises: exercises.filter(({ stage = 0 }) => stage < seen),
			share: shareOf(parts.length, seen, asked)
		},
		phrases: phrases.map((phrase) => ({ ...phrase, isSaved: saved.has(phrase.text) })),
		isTalkedAbout: Boolean(done?.lesson),
		next: done?.lesson ? await nextStep(learner, 'learn', unit.id) : null
	};
};

export const actions: Actions = {
	/** Has it written, for the first time or once more. */
	write: async ({ locals, params }) => {
		const learner = await requireLearner(locals);
		const unit = requireUnit(params.unit);
		if (!claudeLimit.hit(learner.userId)) return fail(429, { error: TOO_MANY_REQUESTS });
		await askForGuide(learner, unit);
	},

	/** On from a part that they have looked at. */
	pass: async ({ request, locals, params }) => {
		const { learner, guide } = await requireGuide(locals, params.unit);
		const part = Number(field(await readForm(request), 'part'));
		if (!Number.isInteger(part) || part < 0) error(400, 'Bad Request');
		await passPart(guide, part);
		await settleGuide(learner.courseId, guide.unit);
	},

	answer: async ({ request, locals, params }) => {
		const { learner, guide } = await requireGuide(locals, params.unit);
		const round = await roundOfGuide(guide);
		const data = await readForm(request);
		const answered = Number(field(data, 'number'));
		if (!(await hasExercise(round, answered))) error(404, 'Not Found');
		const answer = field(data, 'skip') ? '' : readAnswer(data);
		if (!field(data, 'skip') && !answer.trim()) return fail(400, { answered, error: 'There is no answer yet.' });
		await answerExercise(round, answered, answer);
		await settleGuide(learner.courseId, guide.unit);
		return { answered };
	},

	hint: async ({ request, locals, params }) => {
		const { guide } = await requireGuide(locals, params.unit);
		await giveHint(await roundOfGuide(guide), Number(field(await readForm(request), 'number')));
	},

	/** "Mine is right too." */
	dispute: async ({ request, locals, params }) => {
		const { learner, guide } = await requireGuide(locals, params.unit);
		const round = await roundOfGuide(guide);
		const answered = Number(field(await readForm(request), 'number'));
		if (!(await hasExercise(round, answered))) error(404, 'Not Found');
		if (!claudeLimit.hit(learner.userId)) return fail(429, { answered, error: TOO_MANY_REQUESTS });
		try {
			await judgeAnswer(learner, round, answered);
			return { answered };
		} catch (error) {
			if (!(error instanceof ClaudeError)) throw error;
			return fail(502, { answered, error: explainFailure(error) });
		}
	},

	/** All of its phrases. What they mean is known, so nobody has to be asked. */
	save: async ({ locals, params }) => {
		const { learner, unit, guide } = await requireGuide(locals, params.unit);
		const words = phrasesOf(guide.parts).map(({ text, means, when }) => ({
			...{ term: text, meaning: means, kind: 'phrase' as const, note: when, topic: unit.title }
		}));
		await addWords(learner, words, await directionsOf(learner.userId));
	},

	again: async ({ locals, params }) => {
		const { guide } = await requireGuide(locals, params.unit);
		if (!currentJob(guideJob(guide.id))) await repeatGuide(guide);
		redirect(303, `/learn/${guide.unit}`);
	}
};
