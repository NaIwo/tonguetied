import { and, eq } from 'drizzle-orm';
import { usernameKey } from '../validation.ts';
import { db } from './db.ts';
import { hashPassword, verifyPassword } from './password.ts';
import { languages, sessions, users } from './schema.ts';
import type { Verified } from './session.ts';

/** Creates an account. Returns null when the username is taken. */
export async function createUser(username: string, password: string): Promise<Verified | null> {
	const [user] = await db
		.insert(users)
		.values({
			username,
			usernameKey: usernameKey(username),
			name: username,
			passwordHash: await hashPassword(password)
		})
		.onConflictDoNothing({ target: users.usernameKey })
		.returning({ id: users.id, passwordHash: users.passwordHash });
	return user ?? null;
}

/** Returns the user when the credentials are right, otherwise null. */
export async function authenticate(username: string, password: string): Promise<Verified | null> {
	const [user] = await db
		.select({ id: users.id, passwordHash: users.passwordHash })
		.from(users)
		.where(eq(users.usernameKey, usernameKey(username)));
	return (await verifyPassword(user?.passwordHash, password)) && user ? user : null;
}

export const renameUser = (id: string, name: string) =>
	db.update(users).set({ name }).where(eq(users.id, id));

/** Returns false when the language does not exist. */
export async function setLearningLanguage(id: string, code: string) {
	const [language] = await db
		.select({ code: languages.code })
		.from(languages)
		.where(eq(languages.code, code));
	if (!language) return false;
	await db.update(users).set({ learningLanguage: language.code }).where(eq(users.id, id));
	return true;
}

/**
 * Changes the password and signs the user out everywhere, so whoever knew the old password
 * loses access. Returns null when the current password is wrong.
 */
export async function changePassword(
	id: string,
	current: string,
	next: string
): Promise<Verified | null> {
	const [user] = await db
		.select({ passwordHash: users.passwordHash })
		.from(users)
		.where(eq(users.id, id));
	if (!(await verifyPassword(user?.passwordHash, current)) || !user) return null;

	const passwordHash = await hashPassword(next);
	return db.transaction(async (tx) => {
		const [changed] = await tx
			.update(users)
			.set({ passwordHash })
			.where(and(eq(users.id, id), eq(users.passwordHash, user.passwordHash)))
			.returning({ id: users.id, passwordHash: users.passwordHash });
		if (!changed) return null;
		await tx.delete(sessions).where(eq(sessions.userId, id));
		return changed;
	});
}

export const listLanguages = () => db.select().from(languages).orderBy(languages.position);
