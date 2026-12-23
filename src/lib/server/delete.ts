// Deletes what somebody no longer wants the app to have. The database takes everything below it along,
// and what Claude Code keeps of the lessons goes with them.
import { and, desc, eq, isNotNull, ne, type SQL } from 'drizzle-orm';
import { allowClaude, deleteSessions, endClaude } from './claude.ts';
import { signOut } from './claude-login.ts';
import { db } from './db.ts';
import { jobFinished } from './jobs.ts';
import { verifyPassword } from './password.ts';
import { courses, lessons, users } from './schema.ts';
import { lessonJob } from './teacher/teacher.ts';
import { getOwner } from './users.ts';

/** In milliseconds. Any answer is in the database by then, or never will be. */
const SETTLED_AFTER = 10 * 60_000;

/** Drops sessions that are over, and those that no lesson goes on with, as after a change of settings. */
export async function dropSessions(isOver: Parameters<typeof deleteSessions>[0]) {
	const rows = await db
		.select({ session: lessons.claudeSession })
		.from(lessons)
		.where(isNotNull(lessons.claudeSession));
	const used = new Set(rows.map(({ session }) => session));
	const settled = new Date(Date.now() - SETTLED_AFTER);
	await deleteSessions((one) => isOver(one) || (!used.has(one.id) && one.usedAt < settled));
}

/**
 * Removes a user, a course or a lesson. What Claude writes for it is ended first, as it would leave a
 * session that nobody knows of.
 */
async function withSessions(id: string, which: SQL | undefined, remove: () => Promise<unknown>) {
	const theirs = () =>
		db
			.select({ id: lessons.id, session: lessons.claudeSession })
			.from(lessons)
			.innerJoin(courses, eq(courses.id, lessons.courseId))
			.where(which);
	const left = new Set<string | null>(await endClaude(id));
	try {
		// An answer that was there already may still be on its way to the database.
		await Promise.all((await theirs()).map((lesson) => jobFinished(lessonJob(lesson.id))));
		for (const { session } of await theirs()) left.add(session);
		await remove();
	} catch (error) {
		allowClaude(id);
		throw error;
	}
	await dropSessions((session) => left.has(session.id));
}

export const deleteLesson = (id: string) =>
	withSessions(id, eq(lessons.id, id), () => db.delete(lessons).where(eq(lessons.id, id)));

/** Goes on with the language they started last, if there is another one. */
export async function deleteLanguage(userId: string, language: string) {
	const course = and(eq(courses.userId, userId), eq(courses.language, language));
	const [found] = await db.select({ id: courses.id }).from(courses).where(course);
	if (!found) return;
	await withSessions(found.id, course, () =>
		db.transaction(async (tx) => {
			await tx.delete(courses).where(course);
			const [other] = await tx
				.select({ language: courses.language })
				.from(courses)
				.where(eq(courses.userId, userId))
				.orderBy(desc(courses.id))
				.limit(1);
			await tx
				.update(users)
				.set({ learningLanguage: other?.language ?? null })
				.where(and(eq(users.id, userId), eq(users.learningLanguage, language)));
		})
	);
}

/** They go on learning it, so their level is asked for next, as in the beginning. */
export async function startFromZero(userId: string, language: string) {
	const course = and(eq(courses.userId, userId), eq(courses.language, language));
	const [found] = await db.select({ id: courses.id }).from(courses).where(course);
	if (found) await withSessions(found.id, course, () => db.delete(courses).where(course));
}

export const isOnlyAccount = async (userId: string) =>
	(await db.$count(users, ne(users.id, userId))) === 0;

/** The next account would become the first one, and with it whose Claude everybody uses. */
export async function canDeleteAccount(userId: string) {
	if ((await getOwner())?.id !== userId) return true;
	return isOnlyAccount(userId);
}

/** Returns false when the password is wrong. */
export async function deleteAccount(userId: string, password: string) {
	const [user] = await db
		.select({ passwordHash: users.passwordHash })
		.from(users)
		.where(eq(users.id, userId));
	if (!(await verifyPassword(user?.passwordHash, password))) return false;
	await withSessions(userId, eq(courses.userId, userId), async () => {
		// First, as whoever signs up next must never find somebody else's Claude.
		if (await isOnlyAccount(userId)) await signOut();
		await db.delete(users).where(eq(users.id, userId));
	});
	return true;
}
