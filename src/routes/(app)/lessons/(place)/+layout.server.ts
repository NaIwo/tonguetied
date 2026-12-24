import { IN_WRITING_NAMES } from '#lib/corrections.ts';
import { FORGOTTEN_AFTER } from '#lib/begun.ts';
import { endingOf } from '#lib/phrases.ts';
import { askedAbout, scenesAround, SCENES } from '#lib/scenes.ts';
import { fewOf, listBegun } from '#lib/server/begun.ts';
import { getConnection } from '#lib/server/claude-login.ts';
import { clockFor } from '#lib/server/day.ts';
import { explainedIn } from '#lib/server/learner.ts';
import { taughtIn } from '#lib/server/learn/taught.ts';
import { unitFor } from '#lib/server/path.ts';
import { isQuiet } from '#lib/server/quiet.ts';
import { getGreeting, lastWordsIn } from '#lib/server/teacher/lessons.ts';
import { ensureOpening } from '#lib/server/teacher/teacher.ts';
import { requireLearner } from '#lib/server/user.ts';
import { getCorrectionSettings } from '#lib/server/users.ts';
import { ensureGuide, listSteps } from '#lib/server/ways.ts';
import { TEACHER_STYLE_NAMES } from '#lib/teacher-styles.ts';
import type { LayoutServerLoad } from './$types';
import { wantsToWrite } from './how.ts';

const INTERESTS = 3;
const PHRASES = 5;

/** The place itself, which stays in sight under the sheet for those without a voice, see `speak`. */
export const load: LayoutServerLoad = async ({ locals, cookies, url, depends, parent }) => {
	depends('app:begun');
	const learner = await requireLearner(locals);
	const { courseId, level, learning, userId } = learner;
	// So that the first lesson can begin at once.
	if ((await getConnection()).state === 'connected') {
		await ensureGuide(learner);
		await ensureOpening(learner);
	}
	const clock = clockFor(cookies);
	const [{ voice }, unit, begun, corrections] = await Promise.all([
		parent(),
		unitFor(learner),
		listBegun(learner, clock, 'lesson'),
		getCorrectionSettings(userId)
	]);
	const taught = unit && (await taughtIn(courseId, unit.id));
	const steps =
		unit && (await listSteps(courseId, [unit.id], await listBegun(learner, clock, 'learn'))).get(unit.id)!.steps;
	const oldest = clock.startOfDay(-FORGOTTEN_AFTER).getTime();
	const last = begun.find(({ state, at }) => state.is === 'begun' && at > oldest);
	const greeting = unit || last ? '' : await getGreeting(courseId, null);
	const isQuietNow = isQuiet(cookies);
	const canTalk = Boolean(voice.canTalk);
	return {
		explainedIn: explainedIn(learner).code,
		learning: { code: learning.code, name: learning.name, greeting: learning.greeting },
		style: TEACHER_STYLE_NAMES[learner.teacherStyle].title,
		corrects: IN_WRITING_NAMES[corrections.correctsInWriting],
		canTalk,
		/** Whether what begins here is spoken. */
		speaks: canTalk && !isQuietNow && !wantsToWrite(cookies),
		isQuiet: isQuietNow,
		/** What they are in the middle of, with what the teacher has said last. */
		open: last && {
			...{ href: last.href, title: last.title, lang: last.lang, when: last.when, unit: last.unit },
			waits: endingOf(await lastWordsIn(last.id)).replaceAll('**', '')
		},
		topic: unit &&
			steps && {
				...{ id: unit.id, title: unit.title, goal: unit.goal, of: steps.length },
				/** What they have been shown of it, as that is what the talk is made of. */
				phrases: taught?.phrases.slice(0, PHRASES).map(({ text }) => text) ?? [],
				/** Whether its phrases come first: they are neither behind them nor left out. */
				learns: steps.some(({ way, isDone, isLeftOut }) => way === 'learn' && !isDone && !isLeftOut),
				/** Where the phrases are, if there are any yet. */
				learnHref: steps.find(({ way }) => way === 'learn')?.href ?? null,
				isTalkedAbout: Boolean(steps.find(({ way }) => way === 'lesson')?.isDone)
			},
		/** For those who are on no topic. */
		greeting: endingOf(greeting ?? '').replaceAll('**', ''),
		scenes: SCENES[level],
		more: url.searchParams.has('scenes') ? scenesAround(level) : [],
		interests: learner.interests
			.split(/[\n,;]/)
			.map((one) => one.trim())
			.filter(Boolean)
			.slice(0, INTERESTS)
			.join(', '),
		asked: askedAbout(learning.code),
		earlier: fewOf(begun.filter(({ id }) => id !== last?.id), url)
	};
};
