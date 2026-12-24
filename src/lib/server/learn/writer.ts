// Has Claude write the guided lesson of a unit. It is written ahead for the one they are on, as nobody
// should have to wait for the very first thing. If they come sooner, they begin while the rest is written.
import type { AnswerMode } from '../../exercises/types.ts';
import type { GuidePart } from '../../learn.ts';
import { findUnit, type Unit } from '../../path.ts';
import { FIRST_WORDS } from '../../path/words.ts';
import { askClaude, ClaudeError, explainFailure } from '../claude.ts';
import { currentJob } from '../jobs.ts';
import { learnerOfCourse, type Learner } from '../learner.ts';
import { describeUnit } from '../path.ts';
import { getPracticeSettings } from '../users.ts';
import { failureOf, findWork, startWork } from '../works.ts';
import { askForRest, guidePrompt, guideRequest } from './prompts.ts';
import { readGuide } from './script.ts';
import { addGuide, addParts, emptyGuide, findGuide, guideJob, roundOfGuide, settleGuide, type Guide } from './store.ts';
import { listTaught } from './taught.ts';

/** How many parts there are by now, and about how many there will be. */
export type GuideSoFar = { written: number; of: number };
const USUAL = 5;
/** Phrases from before that Claude gets to see. */
const EARLIER = 60;

/** `isAhead`: nobody waits for it yet. */
export const startGuide = (guide: Guide, isAhead = false) =>
	startWork<GuideSoFar>(
		{ kind: 'guide', id: guide.id, courseId: guide.courseId },
		async (report) => {
			const learner = await learnerOfCourse(guide.courseId);
			const unit = findUnit(guide.unit);
			if (!unit) throw new ClaudeError('failed', `There is no unit ${guide.unit}`);
			await emptyGuide(guide);
			const { mode } = await roundOfGuide(guide);
			const earlier = (await listTaught(guide.courseId))
				.filter((one) => one.unit !== guide.unit)
				.flatMap(({ phrases }) => phrases.map(({ text }) => text));
			const asker = {
				...{ language: learner.learning.code, mode, cans: unit.can.length },
				...{ name: learner.name, known: earlier }
			};
			let written = 0;
			let saved = Promise.resolve();
			/** A part is only there with all of its questions, so not before the next one begins. */
			const take = (text: string, isWhole: boolean) => {
				const { stages, dropped, unshown } = readGuide(text, asker);
				const ready = stages.slice(written, isWhole ? undefined : -1);
				if (isWhole && (dropped || unshown.length))
					console.warn(`Learn ${guide.unit}: ${dropped} questions dropped, not shown: ${unshown.join(', ') || 'none'}`);
				if (!ready.length) return;
				written += ready.length;
				const count = written;
				saved = saved
					.then(() => addParts(guide, ready))
					.then(() => report({ written: count, of: Math.max(USUAL, count) }));
				// It is waited for below. Until then nobody would handle it.
				saved.catch(() => {});
			};
			report({ written: 0, of: USUAL });
			const ask = async (prompt: string, before: string) =>
				before +
				(
					await askClaude({
						user: learner.userId,
						belongsTo: [learner.courseId],
						task: 'guide',
						model: learner.helperModel,
						effort: 'low',
						once: true,
						isAhead,
						system: guidePrompt(learner),
						prompt,
						onText: (text) => take(before + text, false)
					}).finally(() => saved.catch(() => {}))
				).text;
			const request = guideRequest(describeUnit(unit, learner.learning.code), earlier.slice(-EARLIER), FIRST_WORDS[unit.id]?.[learner.learning.code]);
			let text = await ask(request, '');
			const { stages, unshown } = readGuide(text, asker);
			const has = (is: GuidePart['is']) => stages.some(({ part }) => part.is === is);
			// Without its end it is no lesson. The phrases are there already, and they can begin.
			if (stages.length && !has('talk')) {
				console.warn(`Learn ${guide.unit}: no talk after ${JSON.stringify(text.slice(-120))}`);
				text = await ask(askForRest(request, text, { hasRule: has('rule'), unshown }), `${text}\n`);
			}
			take(text, true);
			await saved;
			// They may have been waiting at the end of what there was.
			await settleGuide(guide.courseId, guide.unit, true);
			if (!written) throw new ClaudeError('failed', `No guided lesson in: ${text.slice(0, 200)}`);
		},
		explainFailure
	);

/** Beginners pick, whatever they do elsewhere: nobody can write what they have seen once. */
const modeFor = async ({ userId, level }: Learner): Promise<AnswerMode> =>
	level === 'A1' || level === 'A2' ? 'choose' : (await getPracticeSettings(userId)).answerMode;

/** What there is of it, and that it could not be written the last time. */
export async function stateOfGuide(guide: Guide) {
	if (currentJob(guideJob(guide.id))) return 'making';
	const failure = failureOf('guide', guide.id, await findWork('guide', guide.id));
	return failure || !guide.parts.length ? 'missing' : 'whole';
}

/** The guided lesson of a unit, which is written now if it is not there. Counted by the caller. */
export async function askForGuide(learner: Learner, unit: Unit, isAhead = false) {
	// Two clicks get the same one, as there is only one for each unit, and only one job for it.
	const added = await addGuide(learner.courseId, unit.id, await modeFor(learner));
	const guide = added ?? (await findGuide(learner.courseId, unit.id));
	if (guide && (await stateOfGuide(guide)) === 'missing') startGuide(guide, isAhead);
	return guide;
}
