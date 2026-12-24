// Has Claude write rounds of exercises for one learner, and judge an answer that is in doubt. A round
// is one question to Claude. Its exercises are saved one by one, so that the first can be done while
// the rest is still being written.
import { isSame, withoutArticle } from '../../exercises/compare.ts';
import {
	PRACTICE_KINDS,
	type AnswerMode,
	type Exercise,
	type ExerciseKind
} from '../../exercises/types.ts';
import { isTyped } from '../../exercises/check.ts';
import { shuffled } from '../../exercises/ask.ts';
import { YOUR_MISTAKES, YOUR_WORDS } from '../../begun.ts';
import { LEVELS, type Level } from '../../levels.ts';
import { findUnit } from '../../path.ts';
import { askOnce } from '../answers.ts';
import { saidIn, type Known } from '../beginner.ts';
import { askClaude, ClaudeError, explainFailure, type ClaudeRequest } from '../claude.ts';
import { learnerOfCourse, listOpenMistakes, listSkills, type Learner } from '../learner.ts';
import { describeUnit, getPath, knownSoFar, unitFor } from '../path.ts';
import { canJudge } from '../ear/judge.ts';
import { getPracticeSettings } from '../users.ts';
import { startWork } from '../works.ts';
import { wordsForPractice, wordsInProgress } from '../words/reviews.ts';
import { aloudExercises, aloudInMix } from './aloud.ts';
import { listLearning, ownExercises, phraseExercises } from './own.ts';
import { onlyShown, type Limits } from './shown.ts';
import {
	describeExercise,
	knownFor,
	roundPrompt,
	roundRequest,
	verdictPrompt,
	type PracticeKind,
	type RoundRequest
} from './prompts.ts';
import {
	addExercises,
	createRound,
	exercisesOf,
	findDisputed,
	findRound,
	finishRound,
	recentExercises,
	settleDispute,
	type Round
} from './rounds.ts';
import { answerOf, readExercise, readObjects, type Numbers } from './written.ts';

/** What the job tells the page: how many exercises there are, how many there will be, and which kinds
 * are being written. */
export type RoundSoFar = { written: number; of: number; kinds: PracticeKind[] };

const KINDS_AT_ONCE = 4;
/** What can be about a mistake somebody has made. */
const FOR_MISTAKES = new Set<PracticeKind>(['gap', 'build', 'fix', 'change', 'say']);

/** The kinds that make sense at this level. To say something aloud, somebody has to listen. */
export const kindsFor = (level: Level, unwanted: readonly ExerciseKind[] = [], listens = false) =>
	PRACTICE_KINDS.filter(
		({ kind, from }) =>
			LEVELS.indexOf(from) <= LEVELS.indexOf(level) &&
			!unwanted.includes(kind) &&
			(listens || kind !== 'aloud')
	);
/** By Claude, that is. */
export const isWritten = (kind: ExerciseKind): kind is PracticeKind => kind !== 'aloud';

type Plan = {
	level: Level;
	mode: AnswerMode;
	kind: ExerciseKind | null;
	unwanted: readonly ExerciseKind[];
	length: number;
	onlyMistakes: boolean;
};

/**
 * Which kinds a round has, and in which order: a few different ones in turns, and in every turn those
 * first in which there is less to do.
 */
export function planKinds({ level, mode, kind, unwanted, length, onlyMistakes }: Plan): PracticeKind[] {
	const all = kindsFor(level, unwanted).map(({ kind }) => kind).filter(isWritten);
	const fitting = onlyMistakes ? all.filter((one) => FOR_MISTAKES.has(one)) : all;
	const open: PracticeKind[] = fitting.length ? fitting : ['gap'];
	const only = PRACTICE_KINDS.find((one) => one.kind === kind)?.kind;
	if (only && isWritten(only)) return Array<PracticeKind>(length).fill(only);

	const chosen: PracticeKind[] = open.includes('gap') ? ['gap'] : [];
	const add = (kinds: PracticeKind[], count: number) =>
		chosen.push(
			...shuffled(kinds.filter((one) => open.includes(one) && !chosen.includes(one))).slice(0, count)
		);
	// To pick from tiles is the same thing, whatever sentence it is about.
	if (mode === 'type') add(open.filter((one) => isTyped({ kind: one }, mode)), 2);
	else add(['build', 'change', 'say'], 1);
	const others: PracticeKind[] = ['build', 'reply', 'fix', 'guess', 'pair'];
	add(mode === 'type' ? others : others.slice(1), KINDS_AT_ONCE - chosen.length);
	if (!chosen.length) chosen.push(...open);

	const ORDER: PracticeKind[] = ['reply', 'pair', 'gap', 'guess', 'fix', 'build', 'change', 'say'];
	const turn = ORDER.filter((one) => chosen.includes(one));
	return Array.from({ length }, (_, index) => turn[index % turn.length] ?? 'gap');
}

const WORDS_GIVEN = 12;
const MISTAKES_GIVEN = 2;
/** More about the same one would be tiring. The rest of the round is about their topic. */
export const PER_MISTAKE = 2;
const INTERESTS_GIVEN = 3;
const HAD_GIVEN = 10;
/** A word comes back in an exercise of ours after about three rounds. */
const OWN_NOT_AGAIN = 30;
const WEAK_GIVEN = 5;
const LINE_MAX = 80;

/**
 * What a round of a beginner has to keep to: what guided lessons have shown them, and their own words and
 * mistakes. Null for those who have gone past the lesson, as nobody knows what they have seen elsewhere.
 */
function limitsFor(learner: Learner, known: Known | null, round: Pick<Round, 'about' | 'unit'>, own: string[]): Limits | null {
	// Later there are more words than anybody could list.
	if (!known?.isNew) return null;
	if (!known.shown.some(({ unit, phrases }) => phrases.length && (!round.unit || unit === round.unit))) return null;
	const isWish = Boolean(round.about) && round.about !== YOUR_MISTAKES && round.about !== YOUR_WORDS;
	const theirs = { unit: '', phrases: own.map((text) => ({ text })) };
	return {
		...{ known: { ...known, shown: [...known.shown, theirs] }, names: [learner.name], isWish },
		language: learner.learning.code
	};
}

/** Collects what this round needs to know about the learner, and no more. */
async function prepare(learner: Learner, round: Round) {
	const { courseId, level, learning, userId } = learner;
	const settings = await getPracticeSettings(userId);
	const isAboutMistakes = round.about === YOUR_MISTAKES;
	const isAboutWords = round.about === YOUR_WORDS;
	const before = await exercisesOf(round.id);
	const kinds = planKinds({
		level,
		mode: round.mode,
		kind: round.kind,
		unwanted: settings.unwantedKinds,
		length: Math.max(1, round.length - before.length),
		onlyMistakes: isAboutMistakes
	});
	const mistakes = await listOpenMistakes(courseId);
	const forMistakes = isAboutMistakes
		? Math.min(kinds.length, Math.max(1, PER_MISTAKE * mistakes.length - before.length))
		: 0;
	const isFilledUp = isAboutMistakes && forMistakes < kinds.length;
	const unit = isFilledUp ? await unitFor(learner) : findUnit(round.unit);
	const [path, words, skills, had, known] = await Promise.all([
		unit && getPath(learner),
		isAboutWords ? listLearning(courseId) : wordsInProgress(courseId, WORDS_GIVEN),
		unit || round.about ? [] : listSkills(courseId),
		recentExercises(courseId, HAD_GIVEN),
		knownSoFar(learner, unit)
	]);
	const dealtWith = new Set(before.flatMap(({ target }) => target.mistakes ?? []));
	const others = mistakes.filter(({ ids }) => !ids.some((id) => dealtWith.has(id)));
	// The latest ones would always be the same. All of them get their turn.
	const chosen = shuffled(others.length ? others : mistakes).slice(
		0,
		isAboutMistakes ? forMistakes : MISTAKES_GIVEN
	);
	const due = isFilledUp ? null : path?.due;
	const terms = words.map(({ term }) => term);
	const newTerms = terms.filter((term) => {
		const bare = withoutArticle(term, learning.code);
		return !before.some(({ target }) => isSame(target.name, bare, learning.code));
	});
	const cans: Numbers['cans'] = unit
		? unit.can.map((_, can) => (unit.id === round.unit ? { can } : { can, unit: unit.id }))
		: [];
	if (due) cans.push({ can: due.can, unit: due.unit.id });
	const earlier = due && `${cans.length}. ${due.unit.can[due.can]} (from before; one exercise)`;
	const limits = limitsFor(learner, known, round, [...terms, ...mistakes.map(({ right }) => right)]);
	const request: RoundRequest = {
		kinds,
		known: known ? knownFor(known, learner, limits && !limits.isWish ? 0 : kinds.length) : undefined,
		unit: unit
			? [describeUnit(unit, learning.code, path?.progress.get(unit.id)), earlier].filter(Boolean).join('\n')
			: undefined,
		about: isAboutMistakes || isAboutWords ? undefined : round.about,
		mistakes: round.about && !isAboutMistakes ? [] : chosen,
		forMistakes,
		onlyWords: isAboutWords,
		weak: skills
			.filter(({ mastery }) => mastery === 'weak')
			.slice(0, WEAK_GIVEN)
			.map(({ name, note }) => `${name}: ${note}`.slice(0, 2 * LINE_MAX)),
		// When they ask for their words, those the app has used already come again, after the others.
		words: [
			...shuffled(newTerms),
			...(isAboutWords ? shuffled(terms.filter((term) => !newTerms.includes(term))) : [])
		].slice(0, WORDS_GIVEN),
		interests: shuffled(learner.interests.split('\n').filter((line) => line.trim()))
			.slice(0, INTERESTS_GIVEN)
			.map((line) => line.slice(0, LINE_MAX)),
		had: had.map(answerOf).filter(Boolean)
	};
	const numbers: Numbers = { cans, mistakes: request.mistakes.length ? chosen.map(({ ids }) => ids) : [] };
	return { request, numbers, before, limits };
}

/** Writes the exercises of a round. The question to Claude has been counted by the caller. */
export const startRound = (round: Round) =>
	startWork<RoundSoFar>(
		{ kind: 'round', id: round.id, courseId: round.courseId, size: round.length },
		async (report) => {
			const learner = await learnerOfCourse(round.courseId);
			const { request, numbers, before, limits } = await prepare(learner, round);
			const { kinds } = request;
			const soFar = (written: number): RoundSoFar => ({
				written: before.length + written,
				of: before.length + kinds.length,
				kinds: [...new Set(kinds)]
			});
			report(soFar(0));

			const good: Exercise[] = [];
			let read = 0;
			let dropped = 0;
			let saved = Promise.resolve();
			const take = (written: string) => {
				const objects = readObjects(written);
				for (const object of objects.slice(read)) {
					const whole = readExercise(object, round.mode, learner.learning.code, numbers);
					const exercise = whole && limits ? onlyShown(whole, limits) : whole;
					const isNew =
						exercise &&
						kinds.includes(exercise.kind as PracticeKind) &&
						![...before, ...good].some((one) => isSame(answerOf(one), answerOf(exercise), learner.learning.code));
					if (!isNew || good.length >= kinds.length) {
						dropped++;
						continue;
					}
					keep(exercise);
				}
				read = objects.length;
			};
			const keep = (exercise: Exercise) => {
				good.push(exercise);
				const count = good.length;
				saved = saved
					.then(() => addExercises(round.id, [exercise]))
					.then(() => report(soFar(count)));
				// It is waited for below. Until then nobody would handle it.
				saved.catch(() => {});
			};
			try {
				const { text } = await askClaude({
					user: learner.userId,
					belongsTo: [learner.courseId],
					task: 'practice',
					model: learner.helperModel,
					effort: 'low',
					once: true,
					system: roundPrompt(learner, kinds, round.mode),
					prompt: roundRequest(request),
					onText: take
				});
				take(text);
				// What asked for something they have never seen is gone. What they have seen can be asked in more ways.
				if (limits && good.length < kinds.length) {
					const taught = limits.known.shown.filter(({ unit }) => unit && (!round.unit || unit === round.unit));
					const wanted = { mode: round.mode, kinds: round.kind ? [round.kind] : [...kinds, 'question' as const] };
					const about = { ...wanted, language: learner.learning.code, had: [...before, ...good] };
					phraseExercises(saidIn(taught), about).slice(0, kinds.length - good.length).forEach(keep);
				}
				await saved;
				if (!good.length) throw new ClaudeError('failed', `No exercises in: ${text.slice(0, 200)}`);
			} finally {
				if (dropped) console.warn(`Practice: ${dropped} of ${read} exercises could not be used`);
				await saved;
				if (before.length || good.length) await finishRound(round.id);
			}
		},
		explainFailure
	);

export type NewRound = {
	about: string;
	/** The unit it is for, if that is not where they are. */
	unit?: string;
	kind: ExerciseKind | null;
	mode: AnswerMode;
	/** How many exercises. What is in their settings, if it is not said. */
	length?: number;
	/** They cannot talk where they are now. */
	isQuiet?: boolean;
	/** Of what there is to say, only what was off before and is due. */
	isOnlyDue?: boolean;
};

/** Starts a round with what the app can make itself. The rest is for Claude, see `startRound`. */
export async function newRound(learner: Learner, { about, kind, mode, isQuiet = false, ...more }: NewRound) {
	const { courseId } = learner;
	// What they ask for themselves says nothing about the unit they are on.
	const unit = about ? null : await unitFor(learner, more.unit);
	const isAboutMistakes = about === YOUR_MISTAKES;
	const isAboutWords = about === YOUR_WORDS;
	const [settings, mistakes, recent] = await Promise.all([
		getPracticeSettings(learner.userId),
		isAboutMistakes ? listOpenMistakes(courseId) : undefined,
		recentExercises(courseId, OWN_NOT_AGAIN)
	]);
	const length = more.length ?? settings.roundLength;
	const id = await createRound(courseId, { about, kind, mode, length, unit: unit?.id ?? null });
	// Nobody knows whether their words have to do with the topic they ask for.
	if (about && !isAboutMistakes && !isAboutWords) return id;
	const kinds = kind ? [kind] : kindsFor(learner.level, settings.unwantedKinds).map((one) => one.kind);
	const known = await knownSoFar(learner, unit);
	const terms = known?.isNew ? (await wordsForPractice(courseId)).map(({ term }) => term) : [];
	const limits = limitsFor(learner, known, { about, unit: unit?.id ?? null }, [...terms, ...(mistakes ?? []).map(({ right }) => right)]);
	const own = { mode, kinds, length, mistakes, isAboutWords, recent };
	const speaks =
		!about && !kind && !isQuiet && !settings.unwantedKinds.includes('aloud') && (await canListen(learner));
	await addExercises(id, [
		...(await ownExercises(learner, own)).flatMap((one) => (limits ? (onlyShown(one, limits) ?? []) : one)),
		...(speaks ? await aloudExercises(learner, aloudInMix(length), recent) : [])
	]);
	return id;
}

const canListen = ({ userId, learning }: Learner) => canJudge(userId, learning.code);

/** A round of things to say. Null if there is nothing to say yet, or nobody to listen. */
async function aloudRound(learner: Learner, { mode, isOnlyDue = false, ...more }: NewRound) {
	if (!(await canListen(learner))) return null;
	const { courseId, userId } = learner;
	const length = more.length ?? (await getPracticeSettings(userId)).roundLength;
	const recent = await recentExercises(courseId, OWN_NOT_AGAIN);
	const contents = await aloudExercises(learner, length, recent, isOnlyDue);
	if (!contents.length) return null;
	const id = await createRound(courseId, { mode, kind: 'aloud', length: contents.length });
	await addExercises(id, contents);
	return id;
}

/** Starts a round and has Claude write the rest, if it needs one. Null if there is nothing to say aloud. */
export async function beginRound(learner: Learner, about: NewRound) {
	if (about.kind === 'aloud') return aloudRound(learner, about);
	if (!about.kind && !about.about && !about.isQuiet) {
		const { unwantedKinds } = await getPracticeSettings(learner.userId);
		const wanted = kindsFor(learner.level, unwantedKinds, true);
		const id = wanted.every(({ kind }) => kind === 'aloud') && (await aloudRound(learner, about));
		if (id) return id;
	}
	const id = await newRound(learner, about);
	const round = await findRound(learner.courseId, id);
	if (round && (await exercisesOf(id)).length < round.length) startRound(round);
	return id;
}

const VERDICT_SCHEMA = {
	type: 'object',
	properties: { why: { type: 'string' }, isRight: { type: 'boolean' } },
	required: ['why', 'isRight'],
	additionalProperties: false
};
const WHY_MAX = 300;

/**
 * Looks again at an answer that was wrong. Returns null if there is nothing to look at. `heard` is
 * the script, if it is about a recording.
 */
export async function judgeAnswer(learner: Learner, round: Round, number: number, heard = '') {
	const disputed = await findDisputed(round, number);
	if (!disputed) return null;
	const { exercise, answer } = disputed;
	const request: ClaudeRequest = {
		user: learner.userId,
		belongsTo: [learner.courseId],
		task: 'verdict',
		model: learner.helperModel,
		effort: 'low',
		system: verdictPrompt(learner),
		prompt: `${heard && `[What they have listened to]\n${heard}\n\n`}[The exercise]\n${describeExercise(exercise)}\n\n[The learner's answer]\n${
			exercise.kind === 'fix' ? answer.split('\n')[1] : answer
		}`,
		schema: VERDICT_SCHEMA
	};
	// Recordings can be deleted, and with them whatever is about them.
	const asking = round.clipId ? askClaude(request) : askOnce(learner.courseId, request, () => true);
	const { data } = await asking;
	const { why, isRight } = data as { why: string; isRight: boolean };
	const verdict = { isRight, why: why.trim().slice(0, WHY_MAX).toWellFormed() };
	await settleDispute(round, number, verdict);
	return verdict;
}
