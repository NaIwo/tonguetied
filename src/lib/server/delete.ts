// Deletes what somebody no longer wants the app to have. The database takes everything below it along,
// and what Claude Code keeps of the lessons goes with them.
import { and, desc, eq, isNotNull, ne, type SQL } from 'drizzle-orm';
import { deleteSessions } from './claude.ts';
import { signOut } from './claude-login.ts';
import { db } from './db.ts';
import { verifyPassword } from './password.ts';
import { courses, lessons, users } from './schema.ts';
import { getOwner } from './users.ts';

async function withSessions(which: SQL | undefined, remove: () => Promise<unknown>) {
	const rows = await db
		.select({ session: lessons.claudeSession })
		.from(lessons)
		.innerJoin(courses, eq(courses.id, lessons.courseId))
		.where(and(which, isNotNull(lessons.claudeSession)));
	await remove();
	const theirs = new Set(rows.map(({ session }) => session));
	if (theirs.size) await deleteSessions(({ id }) => theirs.has(id));
}

export const deleteLesson = (id: string) =>
	withSessions(eq(lessons.id, id), () => db.delete(lessons).where(eq(lessons.id, id)));

/** Goes on with the language they started last, if there is another one. */
export async function deleteLanguage(userId: string, language: string) {
	const course = and(eq(courses.userId, userId), eq(courses.language, language));
	await withSessions(course, () =>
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
	// First, as whoever signs up next must never find somebody else's Claude.
	if (await isOnlyAccount(userId)) await signOut();
	await withSessions(eq(courses.userId, userId), () => db.delete(users).where(eq(users.id, userId)));
	return true;
}
