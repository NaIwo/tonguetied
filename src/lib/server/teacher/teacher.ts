// The teacher: replies in lessons, reviews them afterwards and suggests what to do next.
// Everything here runs as a job; pages show its progress and read the result from the database.
import { askClaude, ClaudeError, type ClaudeRequest } from '../claude.ts';
import { currentJob, jobFinished, lastFailure, startJob } from '../jobs.ts';
import {
	addInterests,
	describeLearner,
	learnerOfCourse,
	saveSkills,
	saveTopics,
	type Learner,
	type Skill
} from '../learner.ts';
import { describeError } from '../log.ts';
import type { Topic } from '../schema.ts';
import {
	addLearnerMessage,
	addTeacherMessage,
	getLesson,
	listAbandonedLessons,
	listMessages,
	needsReview,
	saveReview,
	type Message
} from './lessons.ts';
import { lessonStart, reviewPrompt, teacherPrompt, topicsPrompt } from './prompts.ts';
import { parseReply, type Reply } from './reply.ts';

const ABANDONED_AFTER = 30 * 60_000;

export const lessonJob = (lessonId: string) => `lesson:${lessonId}`;
export const topicsJob = (courseId: string) => `topics:${courseId}`;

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

			const start = lessonStart(lesson.topic);
			const news = unanswered.map(({ text }) => text).join('\n\n');
			const request: ClaudeRequest = {
				model: learner.teacherModel,
				effort: 'low',
				system: teacherPrompt(learner, await describeLearner(learner)),
				prompt: news || start,
				session: lesson.claudeSession,
				onText: (text) => report(parseReply(text))
			};
			// Used when there is no session to resume: the first message, or one that is gone.
			const fromScratch = {
				...request,
				session: null,
				prompt: earlier.length
					? `${start}\n\n[The lesson so far]\n\n${transcript(earlier)}\n\n[The learner now writes]\n\n${news}`
					: [start, news].filter(Boolean).join('\n\n')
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

const strings = { type: 'array', items: { type: 'string' } };
const object = (properties: Record<string, object>) => ({
	type: 'object',
	properties,
	required: Object.keys(properties),
	additionalProperties: false
});
const REVIEW_SCHEMA = object({
	skills: {
		type: 'array',
		items: object({
			name: { type: 'string' },
			mastery: { type: 'string', enum: ['weak', 'improving', 'known'] },
			note: { type: 'string' }
		})
	},
	interests: strings,
	summary: { type: 'string' }
});
const TOPICS_SCHEMA = object({
	topics: {
		type: 'array',
		minItems: 4,
		maxItems: 4,
		items: object({ title: { type: 'string' }, reason: { type: 'string' } })
	}
});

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

async function suggest(learner: Learner) {
	const { data } = await askClaude({
		model: learner.helperModel,
		effort: 'low',
		system: topicsPrompt(learner),
		prompt: [
			await describeLearner(learner),
			`Suggested last time, so suggest something else:\n${learner.topics.map(({ title }) => `- ${title}`).join('\n') || '- nothing'}`
		].join('\n\n'),
		schema: TOPICS_SCHEMA
	});
	await saveTopics(learner.courseId, (data as { topics: Topic[] }).topics);
}

/** Reviews a lesson and, with what it showed, looks for new topics. */
export const startReview = (lessonId: string, courseId: string) =>
	startJob(
		lessonJob(lessonId),
		'review',
		async () => {
			await review(lessonId);
			startTopics(courseId);
		},
		explainFailure
	);

/** Suggests new topics, first reviewing lessons that were left without finishing. */
export const startTopics = (courseId: string) =>
	startJob(
		topicsJob(courseId),
		'topics',
		async () => {
			const abandoned = await listAbandonedLessons(courseId, new Date(Date.now() - ABANDONED_AFTER));
			await Promise.all(
				abandoned.map(async (id) => {
					// As a job of that lesson, so that nobody writes in it in the meantime.
					startJob(lessonJob(id), 'review', () => review(id), explainFailure);
					await jobFinished(lessonJob(id));
				})
			);
			await suggest(await learnerOfCourse(courseId));
		},
		explainFailure
	);

/** Called when the learner looks for a topic: prepares new ones if there is a reason to. */
export async function refreshTopics({ courseId, topics }: Learner) {
	const key = topicsJob(courseId);
	if (currentJob(key) || lastFailure(key)) return;
	const before = new Date(Date.now() - ABANDONED_AFTER);
	if (!topics.length || (await listAbandonedLessons(courseId, before)).length) startTopics(courseId);
}
