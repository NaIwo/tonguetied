// Questions on the side of a lesson. They are answered in a session of their own and kept out of
// the conversation, so neither the teacher nor the reviews ever see them.
import { and, asc, eq, lte } from 'drizzle-orm';
import { askOnce } from '../answers.ts';
import { ClaudeError, explainFailure, type ClaudeRequest } from '../claude.ts';
import { db } from '../db.ts';
import { startJob } from '../jobs.ts';
import { learnerOfCourse } from '../learner.ts';
import { asides, messages } from '../schema.ts';
import { getLesson } from './lessons.ts';
import { asidePrompt } from './prompts.ts';

export type Aside = typeof asides.$inferSelect;
/** What the page is told while the answer is being written. */
export type AsideSoFar = { id: string; text: string; isSearching?: boolean };

export const asideJob = (lessonId: string) => `aside:${lessonId}`;

const CONTEXT = 6;

export const listAsides = (lessonId: string) =>
	db.select().from(asides).where(eq(asides.lessonId, lessonId)).orderBy(asc(asides.id));

/** Saves a question about a message of the lesson. Null if the message is not in it. */
export async function addAside(
	lessonId: string,
	{ messageId, quote, question }: { messageId: string; quote: string; question: string }
) {
	const [message] = await db
		.select({ id: messages.id })
		.from(messages)
		.where(and(eq(messages.id, messageId), eq(messages.lessonId, lessonId)));
	if (!message) return null;
	const [aside] = await db
		.insert(asides)
		.values({ lessonId, messageId, quote, question })
		.returning();
	return aside ?? null;
}

export const removeAside = (lessonId: string, id: string) =>
	db.delete(asides).where(and(eq(asides.id, id), eq(asides.lessonId, lessonId)));

/** Answers a saved question. */
export const startAside = (lessonId: string, id: string) =>
	startJob<AsideSoFar>(
		asideJob(lessonId),
		'aside',
		async (report) => {
			report({ id, text: '' });
			const { courseId } = await getLesson(lessonId);
			const learner = await learnerOfCourse(courseId);
			const all = await listAsides(lessonId);
			const aside = all.find((one) => one.id === id);
			if (!aside) return;
			const context = await db
				.select({ id: messages.id, author: messages.author, text: messages.text })
				.from(messages)
				.where(and(eq(messages.lessonId, lessonId), lte(messages.id, aside.messageId)))
				.orderBy(asc(messages.id));
			const earlier = all.filter(
				(one) => one.messageId === aside.messageId && one.id < id && one.answer
			);
			const lesson = `[The lesson]\n\n${context
				.slice(-CONTEXT)
				.map(({ author, text }) => `${author === 'teacher' ? 'Teacher' : 'Learner'}: ${text}`)
				.join('\n\n')}`;
			const question = `${aside.quote && `[Marked]\n${aside.quote}\n\n`}[The question]\n${aside.question}`;
			const request: ClaudeRequest = {
				user: learner.userId,
				task: 'aside',
				model: learner.teacherModel,
				effort: 'low',
				once: true,
				system: asidePrompt(learner),
				prompt: [
					lesson,
					...earlier.map(
						({ question, answer }) => `[Asked before]\n${question}\n\n[Your answer]\n${answer}`
					),
					question
				]
					.filter(Boolean)
					.join('\n\n'),
				web: learner.searchesWeb,
				onSearch: () => report({ id, text: '', isSearching: true }),
				onText: (text) => report({ id, text })
			};
			const isGood = ({ text }: { text: string }) => Boolean(text.trim());
			const { text, sources } = await askOnce(courseId, request, isGood, `${lesson}\n\n${question}`);
			if (!text.trim()) throw new ClaudeError('failed', 'The answer was empty');
			await db.update(asides).set({ answer: text.trim(), sources }).where(eq(asides.id, id));
		},
		explainFailure
	);
