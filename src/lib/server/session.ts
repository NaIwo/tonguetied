import { createHash, randomBytes } from 'node:crypto';
import { and, eq, gt, lt } from 'drizzle-orm';
import type { Cookies } from '@sveltejs/kit';
import { db } from './db.ts';
import { sessions, users } from './schema.ts';

const COOKIE = 'tonguetied_session';
const DAY = 24 * 60 * 60 * 1000;
const LIFETIME = 30 * DAY;

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/** A user together with the password hash that was just checked. */
export type Verified = { id: string; passwordHash: string };

/**
 * Starts a session. Returns null when the password has changed since it was checked; the row lock
 * keeps a concurrent password change from missing the new session.
 */
export async function createSession({ id: userId, passwordHash }: Verified) {
	const token = randomBytes(32).toString('base64url');
	const expiresAt = new Date(Date.now() + LIFETIME);
	await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));

	return db.transaction(async (tx) => {
		const [user] = await tx
			.select({ id: users.id })
			.from(users)
			.where(and(eq(users.id, userId), eq(users.passwordHash, passwordHash)))
			.for('share');
		if (!user) return null;
		await tx.insert(sessions).values({ id: hashToken(token), userId, expiresAt });
		return { token, expiresAt };
	});
}

/** Returns the signed-in user, extending the session once half of its lifetime has passed. */
export async function validateSession(token: string) {
	const id = hashToken(token);
	const [row] = await db
		.select({
			expiresAt: sessions.expiresAt,
			user: {
				id: users.id,
				username: users.username,
				name: users.name,
				learningLanguage: users.learningLanguage
			}
		})
		.from(sessions)
		.innerJoin(users, eq(users.id, sessions.userId))
		.where(and(eq(sessions.id, id), gt(sessions.expiresAt, new Date())));
	if (!row) return null;

	let renewedUntil: Date | null = null;
	if (row.expiresAt.getTime() - Date.now() < LIFETIME / 2) {
		renewedUntil = new Date(Date.now() + LIFETIME);
		await db.update(sessions).set({ expiresAt: renewedUntil }).where(eq(sessions.id, id));
	}
	return { sessionId: id, user: row.user, renewedUntil };
}

export type SessionUser = NonNullable<Awaited<ReturnType<typeof validateSession>>>['user'];

export const deleteSession = (id: string) => db.delete(sessions).where(eq(sessions.id, id));

export const readSessionCookie = (cookies: Cookies) => cookies.get(COOKIE);

const cookieOptions = (url: URL) =>
	({
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		// Safari drops Secure cookies on http://localhost.
		secure: url.protocol === 'https:'
	}) as const;

export function setSessionCookie(cookies: Cookies, url: URL, token: string, expires: Date) {
	cookies.set(COOKIE, token, {
		...cookieOptions(url),
		expires
	});
}

export const clearSessionCookie = (cookies: Cookies, url: URL) =>
	cookies.delete(COOKIE, cookieOptions(url));
