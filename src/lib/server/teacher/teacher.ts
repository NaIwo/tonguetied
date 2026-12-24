// The teacher: opens lessons, replies in them and reviews them afterwards.
// Everything here runs as a job; pages show its progress and read the result from the database.
import { askClaude, ClaudeError, explainFailure, type ClaudeRequest } from '../claude.ts';
import { currentJob, hasJustFailed, jobFinished, lastFailure, onlyOnce, startJob } from '../jobs.ts';
import {
	describeLearner,
	describeRecords,
	isCurrent,
	learnerOfCourse,
	listOpenMistakes,
	markFixed,
	savePerson,
	saveSkills,
	type Learner,
	type Skill
} from '../learner.ts';
import type { InWriting } from '../../corrections.ts';
import { findUnit, type Unit } from '../../path.ts';
import {
	describeUnit,
	getPath,
	isStillOn,
	listCanDos,
	pathFor,
	recordEvidence,
	unitFor
} from '../path.ts';
import { claudeLimit } from '../limits.ts';
import { describeError } from '../log.ts';
import type { Opening } from '../schema.ts';
import { getCorrectionSettings, type CorrectionSettings } from '../users.ts';
import {
	addLearnerMessage,
	addTeacherMessage,
	createLesson,
	endLesson,
	getLesson,
	getOpening,
	isEnded,
	lastAnswerAt,
	lastSaid,
	listAbandonedLessons,
	listLessonsSince,
	listMessages,
	needsReview,
	replaceMessage,
	saveOpening,
	saveReview,
	type Lesson,
	type Noted
} from './lessons.ts';
import { takesTones } from '../voice/natural.ts';
import { notesFor, openingPrompt, reviewPrompt, teacherPrompt, toneNote } from './prompts.ts';
import { isWhole, parseReply, type Reply, type ReplySoFar } from './reply.ts';
import { saidThemselves } from './shown.ts';
import { describeTopic, transcript, type Topic } from './topics.ts';

const ABANDONED_AFTER = 30 * 60_000;
/** How many messages from before the last review are read again, to understand the new ones. */
const CONTEXT = 20;

export const lessonJob = (lessonId: string) => `lesson:${lessonId}`;
export const openingJob = (courseId: string) => `opening:${courseId}`;

/** How something has come. `isAloud` if they talk, and the answer is read out. */
export type Said = {
	isAloud: true;
	/** Which recording they have said it in. */
	takeId?: string;
	/** What else is to be done with it while the teacher answers. */
	alongside?: ((messageId: string) => Promise<void>) | undefined;
};

/**
 * Saves a message and starts answering it. Saving is a part of the job, so nothing can slip in
 * while the teacher is writing. Returns false when the teacher or a review is still busy.
 */
export async function sendMessage(lessonId: string, text: string, said?: Said) {
	const saved = Promise.withResolvers<string>();
	const before = async () => {
		saved.resolve(addLearnerMessage(lessonId, text, said?.takeId));
		const id = await saved.promise;
		return { alongside: said?.alongside?.(id) };
	};
	const started = startReply(lessonId, { before, isAloud: said?.isAloud });
	if (started) await saved.promise;
	return started;
}

/** The lesson of a unit they are in the middle of. There is one at a time. */
export const findOpenLesson = async (courseId: string, unit: string) =>
	(await listOpenLessons(courseId)).find((one) => one.unit === unit && one.isAnswered) ?? null;

/**
 * Starts the lesson of the unit they are on, or a free one for those who are on none, with their
 * answer to the greeting. If they have begun it on another page, it goes on.
 */
export const answerGreeting = (learner: Learner, text: string) =>
	onlyOnce(`answer ${learner.courseId} ${text}`, async () => {
		const { courseId } = learner;
		const unit = await unitFor(learner);
		const open = unit && (await findOpenLesson(courseId, unit.id));
		const { id } = open ?? (await createLesson(courseId, unit?.id));
		if (await sendMessage(id, text)) return id;
		// Another answer has come at the same moment, and this one must not be lost.
		const other = await createLesson(courseId, null, false);
		await sendMessage(other.id, text);
		return other.id;
	});

/** Starts a lesson about something else, so that the greeting is still there for later. */
export const startLesson = (courseId: string, text: string, said?: Said) =>
	onlyOnce(`lesson ${courseId} ${text}`, async () => {
		const { id } = await createLesson(courseId, null, false);
		await sendMessage(id, text, said);
		return id;
	});

/**
 * Has the teacher answer what they have really said. It is `old` when it is not what they have said
 * last any more, as in a tab that was left open, and `busy` when the teacher is.
 */
export async function putRight(
	lessonId: string,
	messageId: string,
	text: string
): Promise<'done' | 'old' | 'busy'> {
	const replaced = Promise.withResolvers<boolean>();
	const replace = async () => {
		const last = lastSaid(await getLesson(lessonId), await listMessages(lessonId));
		if (last?.id !== messageId) return false;
		await replaceMessage(lessonId, messageId, text);
		return true;
	};
	const before = async () => {
		replaced.resolve(replace());
		return (await replaced.promise) ? {} : 'nothing';
	};
	if (!startReply(lessonId, { before })) return 'busy';
	return (await replaced.promise) ? 'done' : 'old';
}

/** Lessons to go on with, the latest first, and not those that are being reviewed or soon will be. */
export async function listOpenLessons(courseId: string) {
	const since = new Date(Date.now() - ABANDONED_AFTER);
	const open = await listLessonsSince(courseId, since);
	return open.filter(({ id }) => currentJob(lessonJob(id))?.kind !== 'review');
}

/**
 * Starts the lesson of the unit they are on, or a free one for those who are on none, with the
 * greeting that is ready or a new one.
 */
export async function beginLesson(learner: Learner, unit: Unit | null, isAloud = false) {
	const { courseId, userId } = learner;
	const open = unit && (await listOpenLessons(courseId)).find((lesson) => lesson.unit === unit.id);
	if (open) return open.id;
	// The greeting is about the current unit. The button may be from a page that was left open.
	const isGreeted = !unit || (await isStillOn(learner, unit));
	const { id } = await createLesson(courseId, unit?.id ?? null, isGreeted);
	await begin(id, userId, isAloud);
	return id;
}

/** Starts a conversation about something they have just finished, a scene or a chat. */
export async function talkAbout({ courseId, userId }: Learner, topic: Topic, isAloud: boolean) {
	const { id } = await createLesson(courseId, null, false, topic);
	await begin(id, userId, isAloud);
	return id;
}

/** Has the teacher speak first, if there is no greeting. */
async function begin(lessonId: string, userId: string, isAloud: boolean) {
	// Over the limit, the page of the lesson offers to try again.
	if (!(await listMessages(lessonId)).length && claudeLimit.hit(userId)) startReply(lessonId, { isAloud });
}

/** What the lesson is for, if it is for a unit of the path. */
async function describeGoal(learner: Learner, lesson: Lesson) {
	const unit = findUnit(lesson.unit);
	if (!unit) return '';
	const { progress } = await getPath(learner);
	return describeUnit(unit, learner.learning.code, progress.get(unit.id));
}

const BEGIN_ABOUT = `[They have just finished what this conversation is about and want to talk about it. You have not greeted them. No hello and no summary of it: give the <title>, and begin with one open question about something particular in it.]`;

const BEGIN_SCENE = `[They have just opened the scene and have not said anything. No hello of your own and no <title>: set the scene and say the first line of the person you play.]`;

const BEGIN_CHAT = `[They have just sat down with you and have not said anything. You have not greeted them yet. Say hello in two or three words and begin with the first question. No <title> yet.]`;

const beginningOf = ({ kind }: Topic) =>
	kind === 'scene' ? BEGIN_SCENE : kind === 'chat' ? BEGIN_CHAT : BEGIN_ABOUT;

const BEGIN = `[They have just come in and have not written anything. You have not greeted them yet. Say hello in a few words and begin with what this lesson is for: a small scene or one thing to answer, easy enough for the very start.]`;

/** Splits what they want to see at once from what can wait until the lesson is over. */
const note = ({ small, ...correction }: Reply['corrections'][number], inWriting: InWriting): Noted => ({
	...correction,
	isHeld: inWriting === 'end' || (inWriting === 'matters' && small === true)
});

/** The teacher is done before whatever takes longer than this. */
const PATIENCE = 5000;

type Answering = {
	/**
	 * May start something that belongs to it, which gets a moment to end when the reply is there, or find
	 * that there is nothing to answer.
	 */
	before?: () => Promise<{ alongside?: Promise<void> | undefined } | 'nothing'>;
	/** The reply is read out. So it is anyway if they have said what it answers. */
	isAloud?: boolean | undefined;
};

/** Answers whatever the learner has written since the teacher's last message, or begins. */
export const startReply = (lessonId: string, { before, isAloud = false }: Answering = {}) =>
	startJob<ReplySoFar>(
		lessonJob(lessonId),
		'reply',
		async (report) => {
			const begun = (await before?.()) ?? {};
			if (begun === 'nothing') return;
			const { alongside } = begun;
			alongside?.catch((error) => console.error(describeError(error)));
			const lesson = await getLesson(lessonId);
			const learner = await learnerOfCourse(lesson.courseId);
			const { correctsInWriting, correctsAloud } = await getCorrectionSettings(learner.userId);
			const conversation = await listMessages(lessonId);
			const answeredUpTo = conversation.findLastIndex(({ author }) => author === 'teacher') + 1;
			const earlier = conversation.slice(0, answeredUpTo);
			const unanswered = conversation.slice(answeredUpTo);

			const isSaid = Boolean(unanswered.at(-1)?.takeId);
			const said = unanswered.map(({ text }) => text).join('\n\n');
			const topic = lesson.topic ? await describeTopic(learner, lesson.topic) : '';
			const isSpoken = isAloud || isSaid;
			// Before they have said anything, there is nothing to correct.
			const inWriting = said ? correctsInWriting : 'all';
			const notes = notesFor(learner, isSpoken, inWriting, correctsAloud, isSaid);
			const tones = isSaid && (await takesTones(learner.userId)) && toneNote(learner);
			const news = [notes, tones, said || (topic && lesson.topic ? beginningOf(lesson.topic) : BEGIN)].filter(Boolean).join('\n\n');
			const read = (written: string, finished?: boolean) => {
				const { corrections, ...reply } = parseReply(written, finished);
				return { ...reply, corrections: corrections.map((one) => note(one, correctsInWriting)) };
			};
			const show = (written: string): ReplySoFar => {
				const { corrections, ...reply } = read(written);
				return {
					...{ ...reply, isWhole: isWhole(written) },
					corrections: corrections.filter(({ isHeld }) => !isHeld)
				};
			};
			const request: ClaudeRequest = {
				user: learner.userId,
				belongsTo: [lesson.courseId, lessonId],
				task: 'lesson',
				model: learner.teacherModel,
				effort: 'low',
				system: teacherPrompt(learner, await describeLearner(learner), {
					goal: await describeGoal(learner, lesson),
					topic
				}),
				prompt: news,
				session: lesson.claudeSession,
				web: learner.searchesWeb,
				onSearch: () => report({ ...show(''), isSearching: true }),
				onText: (text) => report(show(text))
			};
			// Used when there is no session to resume: in the first reply, or when it is gone.
			const fromScratch = {
				...request,
				session: null,
				prompt: earlier.length
					? `[The lesson so far]\n\n${transcript(earlier)}\n\n[The learner now writes]\n\n${news}`
					: news
			};
			const answer = await askClaude(lesson.claudeSession ? request : fromScratch).catch((error) => {
				if (error instanceof ClaudeError && error.failure === 'unknown-session')
					return askClaude(fromScratch);
				throw error;
			});

			const reply = read(answer.text, true);
			if (!reply.text) throw new ClaudeError('failed', 'The teacher wrote an empty reply');
			// A session keeps its instructions, so one with outdated settings is not resumed.
			const session = (await isCurrent(learner)) ? answer.session : null;
			await addTeacherMessage(lesson, { ...reply, session, sources: answer.sources }, unanswered);
			await Promise.race([
				alongside?.catch(() => {}),
				new Promise((resolve) => setTimeout(resolve, PATIENCE).unref())
			]);
		},
		explainFailure
	);

const object = (properties: Record<string, object>) => ({
	type: 'object',
	properties,
	required: Object.keys(properties),
	additionalProperties: false
});
const text = { type: 'string' };
const listOf = (items: object) => ({ type: 'array', items });
const REVIEW = {
	skills: listOf(
		object({
			name: text,
			mastery: { type: 'string', enum: ['weak', 'improving', 'known'] },
			note: text
		})
	),
	interests: listOf(text),
	wrongInterests: listOf(text),
	gender: { type: 'string', enum: ['masculine', 'feminine', 'unknown'] },
	fixed: listOf({ type: 'integer' }),
	summary: text,
	next: text
};
const REVIEW_SCHEMA = object(REVIEW);
const REVIEW_WITH_UNIT_SCHEMA = object({
	...REVIEW,
	shown: listOf(object({ can: { type: 'integer' }, words: text }))
});
const OPENING_SCHEMA = object({ greeting: text, ideas: listOf(text) });

/**
 * Notes what the lesson has shown, if there is anything new in it. Unless they have ended it, the last
 * question of the teacher still waits for them.
 */
async function review(lessonId: string, hasEnded: boolean) {
	const lesson = await getLesson(lessonId);
	const conversation = await listMessages(lessonId);
	const last = hasEnded ? conversation.at(-1) : conversation.findLast(({ author }) => author === 'learner');
	if (!last) return;
	if (!needsReview(lesson, conversation)) {
		if (hasEnded && lesson.reviewedUpTo && !isEnded(lesson, conversation)) await endLesson(lessonId, last.id);
		return;
	}

	// What was reviewed before must not count twice: old mistakes would undo later progress.
	const { reviewedUpTo } = lesson;
	const start = conversation.findIndex(({ id }) => !reviewedUpTo || id > reviewedUpTo);
	const news = transcript(conversation.slice(start));
	const earlier = [
		'[Reviewed earlier, only for context]',
		lesson.summary,
		transcript(conversation.slice(Math.max(0, start - CONTEXT), start))
	];

	const learner = await learnerOfCourse(lesson.courseId);
	// Getting it right minutes after the correction proves little, so what is new here stays open.
	const openMistakes = await listOpenMistakes(learner.courseId, conversation[start]?.id);
	const unit = findUnit(lesson.unit) ?? (await pathFor(learner)).unit;
	const { data } = await askClaude({
		user: learner.userId,
		belongsTo: [lesson.courseId, lessonId],
		task: 'review',
		model: learner.helperModel,
		effort: 'low',
		system: reviewPrompt(learner, Boolean(unit)),
		prompt: [
			`[Records so far]\n\n${await describeRecords(learner, openMistakes, news)}`,
			unit && `[Can-dos]\n${listCanDos(unit)}`,
			...(start ? earlier : []),
			`[The lesson]\n\n${news}`
		]
			.filter(Boolean)
			.join('\n\n'),
		schema: unit ? REVIEW_WITH_UNIT_SCHEMA : REVIEW_SCHEMA
	});
	const result = data as {
		skills: Skill[];
		interests: string[];
		wrongInterests: string[];
		gender: 'masculine' | 'feminine' | 'unknown';
		/** Numbers from the list of mistakes to come back to. */
		fixed: number[];
		/** Numbers of can-dos, and what they wrote. */
		shown?: { can: number; words: string }[];
		summary: string;
		next: string;
	};
	const gender = result.gender === 'unknown' ? null : result.gender;
	await saveSkills(learner.courseId, result.skills);
	await savePerson(learner.userId, { ...result, gender });
	for (const number of new Set(result.fixed)) {
		const mistake = openMistakes[number - 1];
		if (mistake) await markFixed(mistake);
	}
	const shown = (result.shown ?? []).filter(({ words }) =>
		saidThemselves(words, conversation, start)
	);
	if (unit && shown.length)
		await recordEvidence(
			learner.courseId,
			[...new Set(shown.map(({ can }) => can))].map((number) => ({
				...{ unit: unit.id, can: number - 1 },
				...{ how: 'produced', right: true }
			})),
			(await lastAnswerAt(lessonId))?.getTime()
		);
	await saveReview(lesson, {
		summary: result.summary.slice(0, 1000),
		next: result.next.slice(0, 300),
		reviewedUpTo: last.id
	});
}

async function prepareOpening(courseId: string) {
	const learner = await learnerOfCourse(courseId);
	const { unit, guidance, text: path } = await pathFor(learner);
	const { data } = await askClaude({
		user: learner.userId,
		task: 'opening',
		model: learner.helperModel,
		effort: 'low',
		system: openingPrompt(learner, guidance),
		prompt: [await describeLearner(learner), path].filter(Boolean).join('\n\n'),
		schema: OPENING_SCHEMA
	});
	// If not, the next visit asks again.
	if ((await isCurrent(learner)) && (await isStillOn(learner, unit)))
		await saveOpening(courseId, data as Opening);
}

/** Reviews a lesson and, if it showed anything, prepares the next one. */
export const startReview = (lessonId: string, courseId: string) =>
	startJob(
		lessonJob(lessonId),
		'review',
		async () => {
			await review(lessonId, true);
			if (!(await getOpening(courseId))) startOpening(courseId);
		},
		explainFailure
	);

/** Lessons they have left without ending them. One that could not be reviewed waits for the learner. */
async function lessonsToReview(courseId: string) {
	const abandoned = await listAbandonedLessons(courseId, new Date(Date.now() - ABANDONED_AFTER));
	return abandoned.filter((id) => !lastFailure(lessonJob(id)));
}

/**
 * Prepares the next lesson, first reviewing lessons that were left without finishing. What is ready
 * is kept unless one of them showed something new.
 */
export const startOpening = (courseId: string) =>
	startJob(
		openingJob(courseId),
		'opening',
		async () => {
			// One after another, because each review builds on the records left by the one before.
			for (const id of await lessonsToReview(courseId)) {
				// As a job of that lesson, so that nobody writes in it in the meantime.
				startJob(lessonJob(id), 'review', () => review(id, false), explainFailure);
				await jobFinished(lessonJob(id));
			}
			if (!(await getOpening(courseId))) await prepareOpening(courseId);
		},
		explainFailure
	);

/**
 * Called when the learner comes to talk: prepares an opening if there is a reason to. Not while they
 * are in a lesson, as its review would make another one necessary.
 */
export async function ensureOpening({ courseId, userId }: Learner) {
	const key = openingJob(courseId);
	if (currentJob(key) || hasJustFailed(key)) return;
	if ((await listOpenLessons(courseId)).some(({ isAnswered }) => isAnswered)) return;
	const upToDate = (await getOpening(courseId)) && !(await lessonsToReview(courseId)).length;
	if (!upToDate && claudeLimit.hit(userId)) startOpening(courseId);
}
