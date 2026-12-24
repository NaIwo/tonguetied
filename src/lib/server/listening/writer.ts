// Has Claude write something to listen to and the exercises about it, in one go. Like in teacher.ts,
// it runs as a job; the page plays the first lines while the others are being written.
import type { ClipKind, ClipLength, Line } from '../../listening.ts';
import type { Level } from '../../levels.ts';
import { findUnit } from '../../path.ts';
import { SPOKEN_LANGUAGES, type Spoken } from '../../speech.ts';
import { askClaude, ClaudeError, explainFailure } from '../claude.ts';
import { learnerOfCourse } from '../learner.ts';
import { describeError } from '../log.ts';
import { newIn, type Known } from '../beginner.ts';
import { describeUnit, getPath, knownSoFar } from '../path.ts';
import { createRound } from '../practice/rounds.ts';
import { getPracticeSettings } from '../users.ts';
import { takesTones } from '../voice/natural.ts';
import { getVoice, prepareSounds } from '../voice/voice.ts';
import { wordsInProgress } from '../words/reviews.ts';
import { findWork, startWork } from '../works.ts';
import { lengthFor, planFor } from './plan.ts';
import { clipPrompt, clipRequest } from './prompts.ts';
import { complete, readScript, type Script } from './script.ts';
import { addClip, clipsBefore, fillClip, findClip, lastLength, roundOf, sameTopic, type Clip } from './store.ts';

export const clipJob = (clipId: string) => `clip:${clipId}`;

/** What can be heard already. */
export type ClipSoFar = Pick<Script, 'title' | 'situation' | 'form' | 'lines' | 'isTold'> & {
	isSearching?: boolean;
};

/** The lines of those that are being written, which only the voices get to know. */
const unfinished = new Map<string, Line[]>();
export async function linesOf(clip: Clip): Promise<Line[]> {
	if (clip.lines.length) return clip.lines;
	// It may have been finished since the clip was read.
	return unfinished.get(clip.id) ?? (await findClip(clip.courseId, clip.id))?.lines ?? [];
}

/**
 * Lines as they go to the browser while there are exercises to do: without what is said. Only a
 * browser that has to read them itself, as no voice is up, is told. `isNew` has a line shown before it is
 * heard, with what it means: nobody can hear what they have never met.
 */
export function unseen(lines: Line[], language: string, isUp: boolean, isNew = (_: Line) => false): Line[] {
	const isRead = isUp && SPOKEN_LANGUAGES.includes(language);
	return lines.map((line) => {
		const { speaker, voice, text, spoken, meaning } = line;
		const isShown = isNew(line);
		return {
			...{ speaker, voice, text: isShown ? text : '', meaning: isShown ? meaning : '' },
			spoken: isRead ? '' : spoken || text
		};
	});
}

/** Whether somebody who has only just begun has never been shown a word of a line. */
export const isNewTo = (known: Known | null, language: string) => ({ text, speaker, meaning }: Line) =>
	Boolean(known?.isShown) && newIn(text, known!, language, { isExact: true, meaning: `${speaker} ${meaning}` }).length > 0;

const HEARD = 8;
const WORDS = 8;
/** In something about nothing in particular, one time out of three is enough for what they like. */
const INTERESTS = 1 / 3;

/** What a voice reads. */
export const spokenOf = ({ text, spoken, voice, tone }: Line, language: string): Spoken => ({
	text: spoken || text,
	...{ language, voice, purpose: 'recording' },
	...(tone && { tone })
});

/** What to ask Claude for. */
async function describe(clip: Clip, minutes: ClipLength) {
	const { courseId, about, form } = clip;
	const learner = await learnerOfCourse(courseId);
	const unit = findUnit(clip.unit);
	const [round, settings, heard, before, words, path, known] = await Promise.all([
		roundOf(clip.id),
		getPracticeSettings(learner.userId),
		clipsBefore(clip, HEARD),
		sameTopic(clip),
		wordsInProgress(courseId, WORDS),
		getPath(learner),
		knownSoFar(learner, unit)
	]);
	const kind = round ? (round.kind as Exclude<ClipKind, 'none'> | null) : 'none';
	const isAnywhere = !about && Math.random() < INTERESTS;
	const plan = planFor(learner.level, kind, settings, minutes, known);
	const request = clipRequest({
		...{ about, before, plan, known },
		// Two who answer each other are easier to follow than one who goes on and on.
		form: form ?? (known?.isNew ? 'conversation' : null),
		path: unit
			? `[The unit they are on]\n${describeUnit(unit, learner.learning.code, path.progress.get(unit.id))}`
			: '',
		interests: isAnywhere || !(about || unit) ? learner.interests.trim() : '',
		words: words.map(({ term }) => term),
		heard: heard.map((one) => `${one.title} (${one.form}): ${one.situation}`)
	});
	const asker = { cans: unit?.can.length ?? 0 };
	return { learner, round, request, asker, plan, known };
}

async function writeClip(clip: Clip, minutes: ClipLength, report: (progress: ClipSoFar) => void) {
	const { learner, round, request, asker, plan, known } = await describe(clip, minutes);
	const { isUp } = await getVoice(learner.userId);
	const isNew = isNewTo(known, learner.learning.code);
	let prepared = 0;
	let reported = '';
	// Without a wish there is nothing to look up.
	const web = learner.searchesWeb && Boolean(clip.about);
	const { text, sources } = await askClaude({
		user: learner.userId,
		belongsTo: [learner.courseId],
		task: 'listening',
		// With so few words every one has to be the right one, and there are not many to pay for.
		model: known?.isNew ? learner.teacherModel : learner.helperModel,
		effort: 'low',
		once: true,
		system: clipPrompt(learner, { web, known, words: plan.words, hasTones: await takesTones(learner.userId) }),
		prompt: request,
		web,
		onSearch: () => {
			prepared = 0;
			reported = '';
			report({ title: '', situation: '', form: null, lines: [], isTold: false, isSearching: true });
		},
		onText: (written) => {
			const finished = written.slice(0, written.lastIndexOf('\n') + 1);
			const { title, situation, form, lines, isTold } = readScript(finished, asker);
			// The title and the situation come first, and there is a while to wait for the rest.
			const news = `${title} ${situation} ${lines.length} ${isTold}`;
			if (news === reported) return;
			reported = news;
			const more = lines.slice(prepared).map((line) => spokenOf(line, learner.learning.code));
			prepareSounds(learner.userId, more).catch((error) => console.error(describeError(error)));
			prepared = lines.length;
			unfinished.set(clip.id, lines);
			report({ title, situation, form, lines: unseen(lines, learner.learning.code, isUp, isNew), isTold });
		}
	});
	const script = readScript(text, asker);
	if (!script.title || script.lines.length < 2)
		throw new ClaudeError('failed', `Nothing to listen to in the answer: ${text.slice(0, 200)}`);
	await fillClip(clip.id, { ...script, sources }, round, complete(script, plan, isNew));
}

/** Writes a clip that has been asked for. */
const startClip = (clip: Clip, minutes: ClipLength) =>
	startWork<ClipSoFar>(
		{ kind: 'clip', id: clip.id, courseId: clip.courseId, size: minutes },
		(report) => writeClip(clip, minutes, report).finally(() => unfinished.delete(clip.id)),
		explainFailure
	);

/** Tries again, as long as it was to be. */
export async function startAgain(clip: Clip, level: Level) {
	startClip(clip, lengthFor(level, (await findWork('clip', clip.id))?.size ?? 0));
}

type Asked = Parameters<typeof addClip>[1] & { kind?: ClipKind | null; minutes?: ClipLength | undefined };
/**
 * Adds a clip, with a round for its exercises unless they only want to listen, and starts on it.
 * Without `minutes` it is as long as the last one.
 */
export async function askForClip(
	{ courseId, userId, level }: { courseId: string; userId: string; level: Level },
	{ kind = null, minutes, ...wish }: Asked
) {
	const length = minutes ?? lengthFor(level, await lastLength(courseId));
	const id = await addClip(courseId, wish);
	if (kind !== 'none') {
		const { answerMode: mode } = await getPracticeSettings(userId);
		const { about, unit } = wish;
		await createRound(courseId, { clipId: id, kind, about, unit, mode });
	}
	const clip = await findClip(courseId, id);
	if (clip) startClip(clip, length);
	return id;
}
