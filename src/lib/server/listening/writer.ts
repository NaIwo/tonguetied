// Has Claude write something to listen to and the exercises about it, in one go. Like in teacher.ts,
// it runs as a job; the page plays the first lines while the others are being written.
import { eq } from 'drizzle-orm';
import type { ClipKind, Line } from '../../listening.ts';
import { findUnit } from '../../path.ts';
import type { Spoken } from '../../speech.ts';
import { askClaude, ClaudeError, explainFailure } from '../claude.ts';
import { db } from '../db.ts';
import { startJob } from '../jobs.ts';
import { explainedIn, learnerOfCourse } from '../learner.ts';
import { describeUnit, getPath } from '../path.ts';
import { addExercises, createRound } from '../practice/rounds.ts';
import { users } from '../schema.ts';
import { prepareSounds } from '../voice/voice.ts';
import { wordsInProgress } from '../words/reviews.ts';
import { planFor } from './plan.ts';
import { clipPrompt, clipRequest } from './prompts.ts';
import { readScript, type Script } from './script.ts';
import { addClip, clipsBefore, fillClip, findClip, roundOf, sameTopic, type Clip } from './store.ts';

export const clipJob = (clipId: string) => `clip:${clipId}`;

/** What can be heard already. */
export type ClipSoFar = Pick<Script, 'title' | 'situation' | 'lines'>;

const HEARD = 8;
const WORDS = 8;
/** In something about nothing in particular, one time out of three is enough for what they like. */
const INTERESTS = 1 / 3;

/** What a voice reads. */
export const spokenOf = ({ text, spoken, voice }: Line, language: string): Spoken => ({
	text: spoken || text,
	...{ language, voice }
});

/** What to ask Claude for. */
async function describe(clip: Clip) {
	const { courseId, about, form } = clip;
	const learner = await learnerOfCourse(courseId);
	const unit = findUnit(clip.unit);
	const [round, [settings], heard, before, words, path] = await Promise.all([
		roundOf(clip.id),
		db
			.select({ roundLength: users.roundLength, unwantedKinds: users.unwantedKinds })
			.from(users)
			.where(eq(users.id, learner.userId)),
		clipsBefore(clip, HEARD),
		sameTopic(clip),
		wordsInProgress(courseId, WORDS),
		getPath(learner)
	]);
	if (!settings) throw new Error('This user does not exist');
	const kind = round ? (round.kind as Exclude<ClipKind, 'none'> | null) : 'none';
	const isAnywhere = !about && Math.random() < INTERESTS;
	const request = clipRequest({
		...{ about, form, before, plan: planFor(learner.level, kind, settings) },
		path: unit
			? `[The unit they are on]\n${describeUnit(unit, learner.learning.code, path.progress.get(unit.id))}`
			: '',
		interests: isAnywhere || !(about || unit) ? learner.interests.trim() : '',
		words: words.map(({ term }) => term),
		heard: heard.map((one) => `${one.title} (${one.form}): ${one.situation}`)
	});
	const asker = {
		cans: unit?.can.length ?? 0,
		isSameLanguage: explainedIn(learner).code === learner.learning.code
	};
	return { learner, round, request, asker };
}

/** Writes a clip that has been asked for. */
export const startClip = (clip: Clip) =>
	startJob<ClipSoFar>(
		clipJob(clip.id),
		'clip',
		async (report) => {
			const { learner, round, request, asker } = await describe(clip);
			let prepared = 0;
			const { text } = await askClaude({
				user: learner.userId,
				task: 'listening',
				model: learner.helperModel,
				effort: 'low',
				once: true,
				system: clipPrompt(learner),
				prompt: request,
				onText: (written) => {
					const finished = written.slice(0, written.lastIndexOf('\n') + 1);
					const { title, situation, lines } = readScript(finished, asker);
					if (lines.length === prepared) return;
					void prepareSounds(
						lines.slice(prepared).map((line) => spokenOf(line, learner.learning.code))
					);
					prepared = lines.length;
					report({ title, situation, lines });
				}
			});
			const script = readScript(text, asker);
			if (!script.title || script.lines.length < 2)
				throw new ClaudeError('failed', `Nothing to listen to in the answer: ${text.slice(0, 200)}`);
			// Before the script, as a clip with a script is finished.
			if (round) await addExercises(round.id, script.exercises);
			await fillClip(clip.id, script);
		},
		explainFailure
	);

/** Adds a clip, with a round for its exercises unless they only want to listen, and starts on it. */
export async function askForClip(
	{ courseId, userId }: { courseId: string; userId: string },
	{ kind, ...wish }: Parameters<typeof addClip>[1] & { kind: ClipKind | null }
) {
	const id = await addClip(courseId, wish);
	if (kind !== 'none') {
		const [settings] = await db.select({ mode: users.answerMode }).from(users).where(eq(users.id, userId));
		const { about, unit } = wish;
		await createRound(courseId, { clipId: id, kind, about, unit, mode: settings?.mode ?? 'choose' });
	}
	const clip = await findClip(courseId, id);
	if (clip) startClip(clip);
	return id;
}
