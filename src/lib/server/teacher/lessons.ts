import { and, asc, desc, eq, exists, gt, inArray, isNull, notExists, or, sql, type SQL } from 'drizzle-orm';
import { db } from '../db.ts';
import { courses, lessons, messages, mistakes } from '../schema.ts';
import type { Correction } from './reply.ts';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export type Lesson = typeof lessons.$inferSelect;
export type Message = Pick<typeof messages.$inferSelect, 'id' | 'author' | 'text'> & {
	corrections: Correction[];
};

export async function createLesson(courseId: string, topic: string | null) {
	const [lesson] = await db.insert(lessons).values({ courseId, topic }).returning();
	if (!lesson) throw new Error('The lesson was not saved');
	return lesson;
}

export async function getLesson(id: string): Promise<Lesson> {
	const [lesson] = await db.select().from(lessons).where(eq(lessons.id, id));
	if (!lesson) throw new Error('This lesson does not exist');
	return lesson;
}

/** Returns null when the lesson does not exist or belongs to somebody else. */
export async function findLesson(userId: string, id: string): Promise<Lesson | null> {
	if (!UUID.test(id)) return null;
	const [row] = await db
		.select({ lesson: lessons })
		.from(lessons)
		.innerJoin(courses, eq(courses.id, lessons.courseId))
		.where(and(eq(lessons.id, id), eq(courses.userId, userId)));
	return row?.lesson ?? null;
}

/** Most recently used first. */
export const listLessons = (courseId: string) =>
	db
		.select({
			id: lessons.id,
			title: sql<string>`coalesce(${lessons.title}, ${lessons.topic}, 'New lesson')`,
			usedAt: sql<Date>`coalesce(max(${messages.createdAt}), ${lessons.createdAt})`
				.mapWith(lessons.createdAt)
				.as('used_at')
		})
		.from(lessons)
		.leftJoin(messages, eq(messages.lessonId, lessons.id))
		.where(eq(lessons.courseId, courseId))
		.groupBy(lessons.id)
		.orderBy(desc(sql`used_at`));

export async function listMessages(lessonId: string): Promise<Message[]> {
	const rows = await db
		.select()
		.from(messages)
		.where(eq(messages.lessonId, lessonId))
		.orderBy(asc(messages.id));
	const corrections = rows.length
		? await db
				.select()
				.from(mistakes)
				.where(inArray(mistakes.messageId, rows.map(({ id }) => id)))
				.orderBy(asc(mistakes.id))
		: [];
	return rows.map(({ id, author, text }) => ({
		id,
		author,
		text,
		corrections: corrections
			.filter(({ messageId }) => messageId === id)
			.map(({ wrong, right, why }) => ({ wrong, right, why }))
	}));
}

export async function addLearnerMessage(lessonId: string, text: string) {
	await db.insert(messages).values({ lessonId, author: 'learner', text });
}

/** Saves a reply together with the corrections of the message it answers. */
export async function addTeacherMessage(
	lesson: Lesson,
	reply: { title: string | null; text: string; corrections: Correction[]; session: string },
	answered: Message | undefined
) {
	await db.transaction(async (tx) => {
		await tx.insert(messages).values({ lessonId: lesson.id, author: 'teacher', text: reply.text });
		if (answered && reply.corrections.length)
			await tx
				.insert(mistakes)
				.values(reply.corrections.map((correction) => ({ messageId: answered.id, ...correction })));
		await tx
			.update(lessons)
			.set({ claudeSession: reply.session, title: lesson.title ?? reply.title })
			.where(eq(lessons.id, lesson.id));
	});
}

export const saveReview = (lessonId: string, summary: string, reviewedUpTo: string) =>
	db.update(lessons).set({ summary, reviewedUpTo }).where(eq(lessons.id, lessonId));

/** Whether the learner has written anything since the last review. */
export const needsReview = (lesson: Pick<Lesson, 'reviewedUpTo'>, conversation: Message[]) =>
	conversation.some(
		({ author, id }) =>
			author === 'learner' && (!lesson.reviewedUpTo || id > lesson.reviewedUpTo)
	);

/** Unreviewed lessons in which nobody has written since `before`, latest first. */
export async function listAbandonedLessons(courseId: string, before: Date) {
	const messageThat = (...conditions: (SQL | undefined)[]) =>
		db
			.select({ id: messages.id })
			.from(messages)
			.where(and(eq(messages.lessonId, lessons.id), ...conditions));
	const rows = await db
		.select({ id: lessons.id })
		.from(lessons)
		.where(
			and(
				eq(lessons.courseId, courseId),
				notExists(messageThat(gt(messages.createdAt, before))),
				exists(
					messageThat(
						eq(messages.author, 'learner'),
						or(isNull(lessons.reviewedUpTo), gt(messages.id, lessons.reviewedUpTo))
					)
				)
			)
		)
		.orderBy(desc(lessons.id))
		.limit(3);
	return rows.map(({ id }) => id);
}
