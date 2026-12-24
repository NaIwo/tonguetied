import { error, fail, redirect, type Cookies } from '@sveltejs/kit';
import { readAnswer } from '#lib/exercises/check.ts';
import type { Exercise } from '#lib/exercises/types.ts';
import type { ClipKind } from '#lib/listening.ts';
import { ClaudeError, explainFailure } from '#lib/server/claude.ts';
import { currentJob, onlyOnce } from '#lib/server/jobs.ts';
import { explainedIn, type Learner } from '#lib/server/learner.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import {
	deleteClip,
	findClip,
	openTranscript,
	roundOf,
	type Clip
} from '#lib/server/listening/store.ts';
import { lengthFor, minutesSaid } from '#lib/server/listening/plan.ts';
import { findUnit } from '#lib/path.ts';
import { knownSoFar } from '#lib/server/path.ts';
import { askForClip, clipJob, isNewTo, startAgain, unseen } from '#lib/server/listening/writer.ts';
import { wordsToSave } from '#lib/server/listening/words.ts';
import { answerExercise, exercisesOf, finishRound, readRound, type Round, type Shown } from '#lib/server/practice/rounds.ts';
import { judgeAnswer } from '#lib/server/practice/writer.ts';
import { isQuiet } from '#lib/server/quiet.ts';
import { readForm } from '#lib/server/request.ts';
import { requireLearner } from '#lib/server/user.ts';
import { getOwner } from '#lib/server/users.ts';
import { nextStep } from '#lib/server/ways.ts';
import { findWork, watchWork } from '#lib/server/works.ts';
import { getVoice } from '#lib/server/voice/voice.ts';
import { findSaved } from '#lib/server/words/store.ts';
import { saveFound } from '#lib/server/words/writer.ts';
import { field, textError } from '#lib/validation.ts';
import { TERM_MAX } from '#lib/words.ts';
import type { Actions, PageServerLoad } from './$types';

async function requireClip(locals: App.Locals, id: string) {
	const learner = await requireLearner(locals);
	const clip = await findClip(learner.courseId, id);
	if (!clip) error(404);
	return { learner, clip };
}

/** The exercise a form is about. */
async function requireExercise(round: Round | null, data: FormData) {
	const number = Number(field(data, 'number'));
	const isThere = round && (await readRound(round)).some((one) => one.number === number);
	if (!isThere) error(404);
	return { round, number };
}

/** Which lines can be read: those of the exercises that are done, unless another one asks about them. */
async function seenIn(round: Round, shown: Shown[]) {
	const places = (one: Exercise | undefined) => {
		if (one?.kind === 'details') return one.fields.map(({ line }) => line);
		return one && 'line' in one && one.line !== undefined ? [one.line] : [];
	};
	const contents = await exercisesOf(round.id);
	const isDone = (index: number) => Boolean(shown[index]?.result);
	const asked = contents.flatMap((one, index) => (isDone(index) ? [] : places(one)));
	const done = contents.flatMap((one, index) => (isDone(index) ? places(one) : []));
	return new Set(done.filter((line) => !asked.includes(line)));
}

/** The words of every line that can be saved, each once. */
async function wordsIn(learner: Learner, { lines }: Clip) {
	const words = wordsToSave(lines, learner.learning.code);
	const saved = await findSaved(learner, words.flat());
	return words.map((line) => line.map((term) => ({ term, isSaved: saved.has(term) })));
}

/** The latest one they have heard, which nothing else tells as long as no question is answered. */
const HEARD = 'heard';
const DAYS = 30;
const rememberHeard = (cookies: Cookies, id: string, url: URL) =>
	cookies.set(HEARD, id, {
		...{ path: '/listening', secure: url.protocol === 'https:' },
		maxAge: DAYS * 24 * 60 * 60
	});

/**
 * Always in this order: to listen, to answer, to read along, and what comes after it. The address says
 * which one, and without it they go on where they have stopped.
 */
export type Step = 'listen' | 'questions' | 'read' | 'done';

export const load: PageServerLoad = async ({ locals, params, url, cookies }) => {
	const { learner, clip } = await requireClip(locals, params.clip);
	// Before the exercises: a job that ends in between would otherwise leave them unseen.
	const writing = currentJob(clipJob(clip.id));
	const round = await roundOf(clip.id);
	const exercises = round && clip.lines.length ? await readRound(round) : [];
	// Earlier, one without exercises was never over.
	if (round && !round.finishedAt && clip.lines.length && !exercises.length) await finishRound(round.id);
	const open = exercises.filter(({ result }) => !result);
	/** Whether what is said can be read: when nothing has to be answered by ear any more. */
	const isOpen = open.every(({ helped }) => helped);
	const seen = round && !isOpen ? await seenIn(round, exercises) : null;
	const isNew = isNewTo(seen && (await knownSoFar(learner, findUnit(clip.unit))), learner.learning.code);
	const hidden = seen && unseen(clip.lines, learner.learning.code, (await getVoice(learner.userId)).isUp, isNew);
	const lines = hidden
		? clip.lines.map((line, index) => (seen.has(index) ? line : hidden[index]!))
		: clip.lines;
	const { id, title, situation, form, about, sources } = clip;
	/** There are some, or will be. */
	const hasQuestions = round !== null && (!lines.length || exercises.length > 0);
	const { searchParams } = url;
	const wanted = Number(searchParams.get('n'));
	const isThere = exercises.some(({ number }) => number === wanted);
	const isRead = isOpen && lines.length > 0;
	const hasHeard = open.length < exercises.length || cookies.get(HEARD) === id;
	const stepOf = (): Step => {
		if (searchParams.has('listen')) return 'listen';
		if (searchParams.has('done') && isRead) return 'done';
		if (searchParams.has('transcript') && isRead) return 'read';
		if (searchParams.has('n')) return hasQuestions ? 'questions' : isRead ? 'read' : 'listen';
		if (exercises.length && !open.length) return 'read';
		return hasQuestions && hasHeard ? 'questions' : 'listen';
	};
	const step = stepOf();
	if (step === 'questions' && open.length === exercises.length) rememberHeard(cookies, id, url);
	const [work, voice] = await Promise.all([findWork('clip', id), getVoice(learner.userId)]);
	return {
		...{ id, title, situation, form, about, sources, lines, exercises },
		...{ step, hasQuestions, hasHeard },
		/** They were in the middle of it, so what they have heard is a while ago. */
		isBack: step === 'questions' && !searchParams.has('n') && exercises.length > 0,
		/** How long it is, more or less, in minutes. */
		length: clip.lines.length ? minutesSaid(clip.lines, learner.level) : lengthFor(learner.level, work?.size ?? 0),
		mode: round?.mode ?? 'choose',
		/** The one that was asked for, or the first one that is left. */
		number: isThere ? wanted : (open[0]?.number ?? null),
		isOpen,
		next: lines.length ? await nextStep(learner, 'listening', clip.unit) : null,
		words: isOpen ? await wordsIn(learner, clip) : [],
		/** Whether they can start the voices, if those are missing. */
		isOwner: !voice.isUp && (await getOwner())?.id === learner.userId,
		isQuiet: isQuiet(cookies),
		writing: lines.length ? null : writing,
		...(await watchWork('clip', id, lines.length > 0)),
		learning: learner.learning,
		languages: {
			learning: learner.learning.code,
			native: learner.native.code,
			explained: explainedIn(learner).code
		}
	};
};

export const actions: Actions = {
	/** Tries again to write one that has been asked for. */
	again: async ({ locals, params }) => {
		const { learner, clip } = await requireClip(locals, params.clip);
		if (clip.lines.length) return;
		if (!claudeLimit.hit(learner.userId)) return fail(429, { error: TOO_MANY_REQUESTS });
		await startAgain(clip, learner.level);
	},

	answer: async ({ request, locals, params }) => {
		const { clip } = await requireClip(locals, params.clip);
		const data = await readForm(request);
		const { round, number } = await requireExercise(await roundOf(clip.id), data);
		const answer = data.has('skip') ? '' : readAnswer(data);
		if (!answer.trim() && !data.has('skip')) return fail(400, { number, answerError: 'Nothing yet.' });
		await answerExercise(round, number, answer, data.has('helped'));
		return { number };
	},

	/** "Mine is right too." */
	dispute: async ({ request, locals, params }) => {
		const { learner, clip } = await requireClip(locals, params.clip);
		const data = await readForm(request);
		const { round, number } = await requireExercise(await roundOf(clip.id), data);
		if (!claudeLimit.hit(learner.userId)) return fail(429, { number, answerError: TOO_MANY_REQUESTS });
		try {
			const heard = clip.lines.map(({ speaker, text }) => `${speaker}: ${text}`).join('\n');
			await judgeAnswer(learner, round, number, heard);
			return { number };
		} catch (error) {
			if (!(error instanceof ClaudeError)) throw error;
			return fail(502, { number, answerError: explainFailure(error) });
		}
	},

	/** What is not answered yet counts as helped from now on. */
	transcript: async ({ locals, params }) => {
		const { clip } = await requireClip(locals, params.clip);
		const round = await roundOf(clip.id);
		if (round) await openTranscript(round.id);
		redirect(303, `/listening/${clip.id}?transcript`);
	},

	/** Several recordings about the same thing are easier with every one. */
	another: async ({ locals, params }) => {
		const { learner, clip } = await requireClip(locals, params.clip);
		if (!clip.lines.length) return;
		if (!claudeLimit.hit(learner.userId)) return fail(429, { clipError: TOO_MANY_REQUESTS });
		const round = await roundOf(clip.id);
		const id = await onlyOnce(`clip after ${clip.id}`, () =>
			askForClip(learner, {
				about: clip.about || clip.title,
				form: null,
				unit: clip.unit,
				kind: round ? (round.kind as ClipKind | null) : 'none'
			})
		);
		redirect(303, `/listening/${id}`);
	},

	/** Saves a word of a line, or of the first one it is in. */
	save: async ({ request, locals, params }) => {
		const { learner, clip } = await requireClip(locals, params.clip);
		const data = await readForm(request);
		const term = field(data, 'term').replace(/\s+/g, ' ').trim();
		const saveError = textError(term, TERM_MAX, 'a word');
		if (saveError) return fail(400, { saveError });
		const line = data.has('line')
			? clip.lines[Number(field(data, 'line'))]
			: clip.lines.find(({ text }) => text.includes(term));
		const context = line?.text ?? '';
		await saveFound(learner, [{ term, context }]);
	},

	delete: async ({ locals, params }) => {
		await deleteClip((await requireLearner(locals)).courseId, params.clip);
		redirect(303, '/listening');
	}
};
