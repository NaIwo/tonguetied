// The teacher: opens lessons, replies in them and reviews them afterwards.
// Everything here runs as a job; pages show its progress and read the result from the database.
import { askClaude, ClaudeError, type ClaudeRequest } from '../claude.ts';
import { currentJob, jobFinished, lastFailure, startJob } from '../jobs.ts';
import {
	addInterests,
	describeLearner,
	learnerOfCourse,
	saveSkills,
	type Skill
} from '../learner.ts';
import { describeError } from '../log.ts';
import type { Opening } from '../schema.ts';
import {
	addLearnerMessage,
	addTeacherMessage,
	getLesson,
	getOpening,
	listAbandonedLessons,
	listMessages,
	needsReview,
	saveOpening,
	saveReview,
	type Message
} from './lessons.ts';
import { openingPrompt, reviewPrompt, teacherPrompt } from './prompts.ts';
import { parseReply, type Reply } from './reply.ts';

const ABANDONED_AFTER = 30 * 60_000;

export const lessonJob = (lessonId: string) => `lesson:${lessonId}`;
export const openingJob = (courseId: string) => `opening:${courseId}`;

export function explainFailure(error: unknown) {
	if (!(error instanceof ClaudeError)) {
		console.error(`Teacher: ${describeError(error)}`);
		return 'Something went wrong. Try again.';
	}
	console.error(`Claude: ${error.failure}: ${error.message}`);
	switch (error.failure) {
		case 'signed-out':
			return 'Claude Code is not signed in. Run: docker compose exec app claude auth login';
		case 'usage-limit':
			return 'The Claude usage limit has been reached. Try again later.';
		case 'unknown-model':
			return 'Claude does not know the chosen model. Change it in Settings.';
		default:
			return 'Claude did not answer. Try again.';
	}
}

const transcript = (conversation: Message[]) =>
	conversation
		.map(({ author, text, corrections }) => {
			const noted = corrections.map(({ wrong, right }) => `\n[corrected: "${wrong}" to "${right}"]`);
			return `${author === 'teacher' ? 'Teacher' : 'Learner'}: ${text}${noted.join('')}`;
		})
		.join('\n\n');

/**
 * Saves a message and starts answering it. Saving is a part of the job, so nothing can slip in
 * while the teacher is writing. Returns false when the teacher or a review is still busy.
 */
export async function sendMessage(lessonId: string, text: string) {
	const saved = Promise.withResolvers<void>();
	const started = startReply(lessonId, () => {
		saved.resolve(addLearnerMessage(lessonId, text));
		return saved.promise;
	});
	if (started) await saved.promise;
	return started;
}

/** Answers whatever the learner has written since the teacher's last message. */
export const startReply = (lessonId: string, before?: () => Promise<void>) =>
	startJob<Reply>(
		lessonJob(lessonId),
		'reply',
		async (report) => {
			await before?.();
			const lesson = await getLesson(lessonId);
			const learner = await learnerOfCourse(lesson.courseId);
			const conversation = await listMessages(lessonId);
			const answeredUpTo = conversation.findLastIndex(({ author }) => author === 'teacher') + 1;
			const earlier = conversation.slice(0, answeredUpTo);
			const unanswered = conversation.slice(answeredUpTo);

			const news = unanswered.map(({ text }) => text).join('\n\n');
			const request: ClaudeRequest = {
				model: learner.teacherModel,
				effort: 'low',
				system: teacherPrompt(learner, await describeLearner(learner)),
				prompt: news,
				session: lesson.claudeSession,
				onText: (text) => report(parseReply(text))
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

			const reply = parseReply(answer.text);
			if (!reply.text) throw new ClaudeError('failed', 'The teacher wrote an empty reply');
			await addTeacherMessage(lesson, { ...reply, session: answer.session }, unanswered.at(-1));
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
const REVIEW_SCHEMA = object({
	skills: listOf(
		object({
			name: text,
			mastery: { type: 'string', enum: ['weak', 'improving', 'known'] },
			note: text
		})
	),
	interests: listOf(text),
	summary: text
});
const OPENING_SCHEMA = object({ greeting: text, ideas: listOf(text) });

async function review(lessonId: string) {
	const lesson = await getLesson(lessonId);
	const conversation = await listMessages(lessonId);
	const last = conversation.at(-1);
	if (!last || !needsReview(lesson, conversation)) return;

	const learner = await learnerOfCourse(lesson.courseId);
	const { data } = await askClaude({
		model: learner.helperModel,
		effort: 'medium',
		system: reviewPrompt(learner),
		prompt: `[Records so far]\n\n${await describeLearner(learner)}\n\n[The lesson]\n\n${transcript(conversation)}`,
		schema: REVIEW_SCHEMA
	});
	const result = data as { skills: Skill[]; interests: string[]; summary: string };
	await saveSkills(learner.courseId, result.skills);
	await addInterests(learner.userId, result.interests);
	await saveReview(lessonId, result.summary, last.id);
}

async function prepareOpening(courseId: string) {
	const learner = await learnerOfCourse(courseId);
	const { data } = await askClaude({
		model: learner.helperModel,
		effort: 'medium',
		system: openingPrompt(learner),
		prompt: await describeLearner(learner),
		schema: OPENING_SCHEMA
	});
	// The settings may have changed in the meantime; the next visit will then ask again.
	if (openingPrompt(await learnerOfCourse(courseId)) === openingPrompt(learner))
		await saveOpening(courseId, data as Opening);
}

/** Reviews a lesson and, with what it showed, prepares the next one. */
export const startReview = (lessonId: string, courseId: string) =>
	startJob(
		lessonJob(lessonId),
		'review',
		async () => {
			await review(lessonId);
			startOpening(courseId);
		},
		explainFailure
	);

/** Prepares the next lesson, first reviewing lessons that were left without finishing. */
export const startOpening = (courseId: string) =>
	startJob(
		openingJob(courseId),
		'opening',
		async () => {
			const abandoned = await listAbandonedLessons(courseId, new Date(Date.now() - ABANDONED_AFTER));
			await Promise.all(
				abandoned.map(async (id) => {
					// As a job of that lesson, so that nobody writes in it in the meantime.
					startJob(lessonJob(id), 'review', () => review(id), explainFailure);
					await jobFinished(lessonJob(id));
				})
			);
			await prepareOpening(courseId);
		},
		explainFailure
	);

/** Called when the learner comes to talk: prepares an opening if there is a reason to. */
export async function ensureOpening(courseId: string) {
	const key = openingJob(courseId);
	if (currentJob(key) || lastFailure(key)) return;
	const before = new Date(Date.now() - ABANDONED_AFTER);
	const upToDate =
		(await getOpening(courseId)) && !(await listAbandonedLessons(courseId, before)).length;
	if (!upToDate) startOpening(courseId);
}
