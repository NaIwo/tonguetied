import { and, asc, desc, eq, exists, gt, inArray, isNull, max, notExists, or, sql, type SQL } from 'drizzle-orm';
import { db } from '../db.ts';
import { courses, lessons, messages, mistakes, type Opening } from '../schema.ts';
import type { Correction } from '../../corrections.ts';
import { cutOff } from '../../cut-off.ts';
import { findUnit } from '../../path.ts';
import { CHATS, findScene, isChat } from '../../scenes.ts';
import type { Topic } from './topics.ts';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export type Lesson = typeof lessons.$inferSelect;
/** `isHeld` until the lesson is over, as they want it. */
export type Noted = Correction & { isHeld: boolean };
export type Message = Pick<
	typeof messages.$inferSelect,
	'id' | 'author' | 'text' | 'sources' | 'takeId' | 'mispronounced'
> & { corrections: Noted[] };

/** What to call a lesson. The teacher gives it a title once it is about something, unless it has one of ours. */
export const titleOf = ({ title, unit, topic = null }: Pick<Lesson, 'title' | 'unit'> & Partial<Pick<Lesson, 'topic'>>) =>
	title ?? sceneOf(topic)?.title ?? chatOf(topic)?.title ?? findUnit(unit)?.title ?? 'New lesson';
const sceneOf = (topic: Topic | null) => (topic?.kind === 'scene' ? findScene(topic.id) : null);
const chatOf = (topic: Topic | null) =>
	topic?.kind === 'chat' && isChat(topic.id) ? CHATS[topic.id] : null;

/** The lesson of a unit, about a topic, or about neither, that waits for its first answer. */
async function findWaiting(
	tx: Pick<typeof db, 'select'>,
	courseId: string,
	unit: string | null,
	topic: Topic | null = null
) {
	const [waiting] = await tx
		.select()
		.from(lessons)
		.where(
			and(
				eq(lessons.courseId, courseId),
				unit ? eq(lessons.unit, unit) : isNull(lessons.unit),
				topic ? eq(lessons.topic, topic) : isNull(lessons.topic),
				notExists(messageThat(byLearner))
			)
		)
		.orderBy(desc(lessons.id))
		.limit(1);
	return waiting ?? null;
}

/**
 * Starts a lesson. If they are to be greeted and an opening is ready, it begins with that and uses it
 * up. Only one lesson of a unit, about a topic, or with a greeting, waits for its first answer, however
 * often the button is pressed.
 */
export const createLesson = (
	courseId: string,
	unit: string | null = null,
	isGreeted = true,
	topic: Topic | null = null
): Promise<Lesson> =>
	db.transaction(async (tx) => {
		const [course] = await tx
			.select({ opening: courses.opening })
			.from(courses)
			.where(eq(courses.id, courseId))
			.for('update');
		if (unit || topic || isGreeted) {
			const waiting = await findWaiting(tx, courseId, unit, topic);
			if (waiting) return waiting;
		}
		const opening = isGreeted ? course?.opening : null;
		const ideas = opening?.ideas ?? [];
		const [lesson] = await tx.insert(lessons).values({ courseId, unit, topic, ideas }).returning();
		if (!lesson) throw new Error('The lesson was not saved');
		if (opening) {
			const { greeting } = opening;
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

/** What the teacher says first in the next lesson, which may be there already. */
export async function getGreeting(courseId: string, unit: string | null) {
	const waiting = await findWaiting(db, courseId, unit);
	if (!waiting) return (await getOpening(courseId))?.greeting ?? null;
	return (await listMessages(waiting.id))[0]?.text ?? null;
}

/** An idea is used up once a lesson has begun with it. */
export async function dropIdea(courseId: string, idea: string) {
	const opening = await getOpening(courseId);
	if (!opening?.ideas.includes(idea)) return;
	const ideas = opening.ideas.filter((one) => one !== idea);
	await saveOpening(courseId, { ...opening, ideas });
}

export const saveOpening = (courseId: string, opening: Opening) =>
	db.update(courses).set({ opening }).where(eq(courses.id, courseId));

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

/** What the teacher has said last. */
export async function lastWordsIn(lessonId: string) {
	const [message] = await db
		.select({ text: messages.text })
		.from(messages)
		.where(and(eq(messages.lessonId, lessonId), eq(messages.author, 'teacher')))
		.orderBy(desc(messages.id))
		.limit(1);
	return message?.text ?? '';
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
	return rows.map(({ id, author, text, sources, takeId, mispronounced }) => ({
		...{ id, author, text, sources, takeId, mispronounced },
		corrections: corrections
			.filter(({ messageId }) => messageId === id)
			.map(({ wrong, right, why, isHeld }) => ({ wrong, right, why, isHeld }))
	}));
}

/** With `takeId`, they have said it. The same recording never becomes two messages. */
export async function addLearnerMessage(lessonId: string, text: string, takeId: string | null = null) {
	const [message] = await db
		.insert(messages)
		.values({ lessonId, author: 'learner', text, takeId })
		.returning({ id: messages.id });
	if (!message) throw new Error('The message was not saved');
	return message.id;
}

/** The message that this recording is already, where, and whose it is. */
export async function messageOfTake(takeId: string) {
	const [row] = await db
		.select({ id: messages.id, text: messages.text, lessonId: messages.lessonId, userId: courses.userId })
		.from(messages)
		.innerJoin(lessons, eq(lessons.id, messages.lessonId))
		.innerJoin(courses, eq(courses.id, lessons.courseId))
		.where(eq(messages.takeId, takeId));
	return row ?? null;
}

/** Whether a message still says this. It may have been put right, or deleted. */
const stillSays = (messageId: string, text: string) =>
	and(eq(messages.id, messageId), eq(messages.text, text));
export const isStill = async (messageId: string, text: string) =>
	(await db.$count(messages, stillSays(messageId, text))) > 0;

/** Marks words of a message, unless it says something else by now. */
export const setMispronounced = (messageId: string, text: string, mispronounced: string[]) =>
	db.update(messages).set({ mispronounced }).where(stillSays(messageId, text));

/** What can still be put right: what they have said last, until the lesson is over. */
export function lastSaid(lesson: Pick<Lesson, 'reviewedUpTo'>, conversation: Message[]) {
	const last = conversation.findLast(({ author }) => author === 'learner');
	return last?.takeId && !isOver(lesson, last) ? last : null;
}

/** Leaves of the last reply what was heard of it. False if it is no beginning of that. */
export async function cutLastReply(lessonId: string, heard: string) {
	const last = (await listMessages(lessonId)).at(-1);
	if (last?.author !== 'teacher' || !last.text.startsWith(heard) || last.text === heard) return false;
	await db.update(messages).set({ text: cutOff(last.text, heard) }).where(eq(messages.id, last.id));
	return true;
}

/** Changes a message, and forgets whatever was made of it. `session` is one that can go back to before it. */
export const replaceMessage = (lessonId: string, messageId: string, text: string, session: string | null = null) =>
	db.transaction(async (tx) => {
		await tx.delete(mistakes).where(eq(mistakes.messageId, messageId));
		await tx.delete(messages).where(and(eq(messages.lessonId, lessonId), gt(messages.id, messageId)));
		await tx.update(messages).set({ text, mispronounced: [] }).where(eq(messages.id, messageId));
		// The teacher remembers it there.
		await tx.update(lessons).set({ claudeSession: session }).where(eq(lessons.id, lessonId));
	});

/** Saves a reply together with the corrections of the messages it answers. Returns its id. */
export async function addTeacherMessage(
	lesson: Lesson,
	reply: {
		title: string | null;
		text: string;
		corrections: Noted[];
		session: string | null;
		sources: string[];
	},
	answered: Message[]
) {
	return db.transaction(async (tx) => {
		const { text, sources } = reply;
		const [message] = await tx
			.insert(messages)
			.values({ lessonId: lesson.id, author: 'teacher', text, sources })
			.returning({ id: messages.id });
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
			.set({ claudeSession: reply.session, title: lesson.title ?? (sceneOf(lesson.topic) ? null : reply.title) })
			.where(eq(lessons.id, lesson.id));
		return message?.id ?? '';
	});
}

/** In characters. */
export const NAME_MAX = 60;
export const renameLesson = (id: string, title: string) =>
	db.update(lessons).set({ title }).where(eq(lessons.id, id));

/** Nothing new was said since it was reviewed, but now it is over. */
export const endLesson = (id: string, lastMessage: string) =>
	db.update(lessons).set({ reviewedUpTo: lastMessage }).where(eq(lessons.id, id));

/** An opening from before the review says nothing about this lesson, so it goes. */
export const saveReview = (
	{ id, courseId }: Lesson,
	review: Pick<Lesson, 'summary' | 'next' | 'reviewedUpTo'>
) =>
	db.transaction(async (tx) => {
		await tx.update(lessons).set(review).where(eq(lessons.id, id));
		await tx.update(courses).set({ opening: null }).where(eq(courses.id, courseId));
	});

/** After so many answers, a talk could end at any time. */
export const LONG_TALK = 6;

/** Whether what this message shows is in the records. */
export const isOver = ({ reviewedUpTo }: Pick<Lesson, 'reviewedUpTo'>, { id }: Pick<Message, 'id'>) =>
	reviewedUpTo !== null && id <= reviewedUpTo;

/** They have ended it. One they have only left waits for them with what the teacher said last. */
export const isEnded = (lesson: Pick<Lesson, 'reviewedUpTo'>, conversation: Pick<Message, 'id'>[]) => {
	const last = conversation.at(-1);
	return last !== undefined && isOver(lesson, last);
};

/** Whether the learner has written anything since the last review. */
export const needsReview = (lesson: Pick<Lesson, 'reviewedUpTo'>, conversation: Message[]) =>
	conversation.some((message) => message.author === 'learner' && !isOver(lesson, message));

export async function lastAnswerAt(lessonId: string) {
	const [row] = await db
		.select({ at: max(messages.createdAt) })
		.from(messages)
		.where(and(eq(messages.lessonId, lessonId), eq(messages.author, 'learner')));
	return row?.at ?? null;
}

/** From where on what they said counts for the path: they may have started it again since. */
export async function firstOnPath(lessonId: string) {
	const [row] = await db
		.select({ id: messages.id })
		.from(messages)
		.innerJoin(lessons, eq(lessons.id, messages.lessonId))
		.innerJoin(courses, eq(courses.id, lessons.courseId))
		.where(
			and(
				eq(messages.lessonId, lessonId),
				or(isNull(courses.pathBegunAt), gt(messages.createdAt, courses.pathBegunAt))
			)
		)
		.orderBy(asc(messages.id))
		.limit(1);
	return row?.id ?? null;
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
	const lastMessageAt = db
		.select({ at: max(messages.createdAt) })
		.from(messages)
		.where(eq(messages.lessonId, lessons.id));
	const rows = await db
		.select({
			id: lessons.id,
			title: lessons.title,
			unit: lessons.unit,
			isAnswered: isAnswered.mapWith(Boolean),
			usedAt: sql<Date>`coalesce(${lastMessageAt}, ${lessons.createdAt})`.mapWith(lessons.createdAt)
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

/** Unreviewed lessons in which nobody has written since `before`, oldest first. */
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
		.orderBy(asc(lessons.id));
	return rows.map(({ id }) => id);
}
