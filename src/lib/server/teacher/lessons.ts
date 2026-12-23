import { and, asc, desc, eq, exists, gt, inArray, isNull, max, notExists, or, sql, type SQL } from 'drizzle-orm';
import { db } from '../db.ts';
import { courses, lessons, messages, mistakes, type Opening } from '../schema.ts';
import type { Correction } from '../../corrections.ts';
import { findUnit } from '../../path.ts';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export type Lesson = typeof lessons.$inferSelect;
export type Message = Pick<typeof messages.$inferSelect, 'id' | 'author' | 'text'> & {
	corrections: Correction[];
};

/** What to call a lesson. The teacher gives it a title once it is about something. */
export const titleOf = ({ title, unit }: Pick<Lesson, 'title' | 'unit'>) =>
	title ?? findUnit(unit)?.title ?? 'New lesson';

/**
 * Starts a lesson with the opening that is ready, if there is one, and uses it up. A unit has only
 * one lesson that waits for its first answer, however often the button is pressed.
 */
export const createLesson = (
	courseId: string,
	unit: string | null = null,
	isGreeted = true
): Promise<Lesson> =>
	db.transaction(async (tx) => {
		const [course] = await tx
			.select({ opening: courses.opening })
			.from(courses)
			.where(eq(courses.id, courseId))
			.for('update');
		if (unit) {
			const [waiting] = await tx
				.select()
				.from(lessons)
				.where(
					and(
						eq(lessons.courseId, courseId),
						eq(lessons.unit, unit),
						notExists(messageThat(byLearner))
					)
				)
				.orderBy(desc(lessons.id))
				.limit(1);
			if (waiting) return waiting;
		}
		const [lesson] = await tx.insert(lessons).values({ courseId, unit }).returning();
		if (!lesson) throw new Error('The lesson was not saved');
		if (course?.opening && isGreeted) {
			const { greeting } = course.opening;
			await tx.insert(messages).values({ lessonId: lesson.id, author: 'teacher', text: greeting });
			await tx.update(courses).set({ opening: null }).where(eq(courses.id, courseId));
		}
		return lesson;
	});

export async function getOpening(courseId: string): Promise<Opening | null> {
	const [course] = await db
		.select({ opening: courses.opening })
		.from(courses)
		.where(eq(courses.id, courseId));
	return course?.opening ?? null;
}

export const saveOpening = (courseId: string, opening: Opening) =>
	db.update(courses).set({ opening }).where(eq(courses.id, courseId));

/**
 * Makes the teacher take changed settings into account: openings are written again, and lessons go
 * on in a new session, because a session keeps the instructions it started with.
 */
export async function forgetInstructions(userId: string) {
	const theirs = db.select({ id: courses.id }).from(courses).where(eq(courses.userId, userId));
	await db.update(lessons).set({ claudeSession: null }).where(inArray(lessons.courseId, theirs));
	await db.update(courses).set({ opening: null }).where(eq(courses.userId, userId));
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
export async function listLessons(courseId: string) {
	const rows = await db
		.select({
			id: lessons.id,
			title: lessons.title,
			unit: lessons.unit,
			usedAt: sql<Date>`coalesce(max(${messages.createdAt}), ${lessons.createdAt})`
				.mapWith(lessons.createdAt)
				.as('used_at')
		})
		.from(lessons)
		.leftJoin(messages, eq(messages.lessonId, lessons.id))
		.where(eq(lessons.courseId, courseId))
		.groupBy(lessons.id)
		.orderBy(desc(sql`used_at`));
	return rows.map((row) => ({ id: row.id, title: titleOf(row), usedAt: row.usedAt }));
}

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

/** Saves a reply together with the corrections of the messages it answers. */
export async function addTeacherMessage(
	lesson: Lesson,
	reply: { title: string | null; text: string; corrections: Correction[]; session: string | null },
	answered: Message[]
) {
	await db.transaction(async (tx) => {
		await tx.insert(messages).values({ lessonId: lesson.id, author: 'teacher', text: reply.text });
		if (reply.corrections.length)
			await tx.insert(mistakes).values(
				reply.corrections.map((correction) => {
					const source = answered.findLast(({ text }) => text.includes(correction.wrong));
					const messageId = (source ?? answered.at(-1))?.id;
					return { courseId: lesson.courseId, messageId, ...correction };
				})
			);
		await tx
			.update(lessons)
			.set({ claudeSession: reply.session, title: lesson.title ?? reply.title })
			.where(eq(lessons.id, lesson.id));
	});
}

export const saveReview = (
	lessonId: string,
	review: Pick<Lesson, 'summary' | 'next' | 'reviewedUpTo'>
) => db.update(lessons).set(review).where(eq(lessons.id, lessonId));

/** Whether the learner has written anything since the last review. */
export const needsReview = (lesson: Pick<Lesson, 'reviewedUpTo'>, conversation: Message[]) =>
	conversation.some(
		({ author, id }) =>
			author === 'learner' && (!lesson.reviewedUpTo || id > lesson.reviewedUpTo)
	);

export async function lastAnswerAt(lessonId: string) {
	const [row] = await db
		.select({ at: max(messages.createdAt) })
		.from(messages)
		.where(and(eq(messages.lessonId, lessonId), eq(messages.author, 'learner')));
	return row?.at ?? null;
}

const messageThat = (...conditions: (SQL | undefined)[]) =>
	db
		.select({ id: messages.id })
		.from(messages)
		.where(and(eq(messages.lessonId, lessons.id), ...conditions));
const byLearner = eq(messages.author, 'learner');
const isUnreviewed = or(isNull(lessons.reviewedUpTo), gt(messages.id, lessons.reviewedUpTo));

/** Lessons to go on with, the latest first: written in since `since`, or not answered at all. */
export async function listLessonsSince(courseId: string, since: Date) {
	const isAnswered = exists(messageThat(byLearner));
	const rows = await db
		.select({
			id: lessons.id,
			title: lessons.title,
			unit: lessons.unit,
			isAnswered: isAnswered.mapWith(Boolean)
		})
		.from(lessons)
		.where(
			and(
				eq(lessons.courseId, courseId),
				or(
					notExists(messageThat(byLearner)),
					and(
						exists(messageThat(byLearner, isUnreviewed)),
						exists(messageThat(gt(messages.createdAt, since)))
					)
				)
			)
		)
		.orderBy(desc(lessons.id));
	return rows.map((row) => ({ ...row, title: titleOf(row) }));
}

/** Unreviewed lessons in which nobody has written since `before`, oldest first, a few at a time. */
export async function listAbandonedLessons(courseId: string, before: Date) {
	const rows = await db
		.select({ id: lessons.id })
		.from(lessons)
		.where(
			and(
				eq(lessons.courseId, courseId),
				notExists(messageThat(gt(messages.createdAt, before))),
				exists(messageThat(byLearner, isUnreviewed))
			)
		)
		.orderBy(asc(lessons.id))
		.limit(3);
	return rows.map(({ id }) => id);
}
