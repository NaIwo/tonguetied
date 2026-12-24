// Runs against a real Postgres: docker compose -f compose.dev.yaml run --rm --build test
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { closeDb, db, migrate } from './db.ts';
import { languages, sessions, users } from './schema.ts';
import {
	createSession,
	deleteSession,
	hashToken,
	validateSession,
	type Verified
} from './session.ts';
import {
	authenticate,
	changePassword,
	createUser,
	getSettings,
	listLanguages,
	renameUser,
	setLearningLanguage,
	setLevel,
	setNativeLanguage
} from './users.ts';

const DAY = 24 * 60 * 60 * 1000;

async function newUser(username = 'Sam') {
	const user = await createUser(username, 'good-password');
	if (!user) throw new Error('username taken');
	return user;
}

async function signIn(user: Verified) {
	const session = await createSession(user);
	if (!session) throw new Error('password has changed');
	return session;
}

beforeAll(async () => {
	// This suite empties tables, so it must never run against a real database.
	if (process.env.PGHOST !== 'test-db' && !process.env.PGDATABASE?.startsWith('test_'))
		throw new Error('Run the tests with compose.dev.yaml');
	await migrate();
});
beforeEach(async () => {
	await db.delete(users);
});
afterAll(closeDb);

it('stores a password hash, never the password', async () => {
	const { id } = await newUser();
	const [user] = await db.select().from(users).where(eq(users.id, id));
	expect(user?.passwordHash).toMatch(/^\$argon2id\$/);
	expect(JSON.stringify(user)).not.toContain('good-password');
});

it('signs in with any letter case, but only with the right password', async () => {
	const { id } = await newUser('Édith');
	expect(await authenticate('éDITH', 'good-password')).toMatchObject({ id });
	expect(await authenticate('Édith', 'wrong-password')).toBeNull();
	expect(await authenticate('nobody', 'good-password')).toBeNull();
});

it('gives a username to one person, even when two ask at the same time', async () => {
	const ids = await Promise.all([createUser('Sam', 'good-password'), createUser('sam', 'other-password')]);
	expect(ids.filter(Boolean)).toHaveLength(1);
});

it('returns the signed-in user and stores only a hash of the token', async () => {
	const user = await newUser();
	const { token } = await signIn(user);
	expect(await validateSession(token)).toEqual({
		sessionId: hashToken(token),
		user: { id: user.id, username: 'Sam' },
		renewedUntil: null
	});
	const [stored] = await db.select().from(sessions);
	expect(stored?.id).not.toBe(token);
	expect(await validateSession('anything')).toBeNull();
});

it('ends a session on sign-out and after it expires', async () => {
	const user = await newUser();
	const first = await signIn(user);
	const second = await signIn(user);
	await deleteSession(hashToken(first.token));
	expect(await validateSession(first.token)).toBeNull();
	expect(await validateSession(second.token)).not.toBeNull();

	await db.update(sessions).set({ expiresAt: new Date(Date.now() - 1000) });
	expect(await validateSession(second.token)).toBeNull();
});

it('extends a session that is close to expiring, and only that one', async () => {
	const user = await newUser();
	const { token } = await signIn(user);
	const other = await signIn(user);
	await db.update(sessions).set({ expiresAt: new Date(Date.now() + DAY) });
	const renewed = (await validateSession(token))?.renewedUntil;
	expect(renewed?.getTime()).toBeGreaterThan(Date.now() + 29 * DAY);
	expect((await validateSession(token))?.renewedUntil).toBeNull();
	expect((await validateSession(other.token))?.renewedUntil).not.toBeNull();
});

it('changes the password and signs out every device of that user only', async () => {
	const user = await newUser();
	const { token } = await signIn(user);
	const bystander = await newUser('Eva');
	const bystanderSession = await signIn(bystander);

	expect(await changePassword(user.id, 'wrong-password', 'new-password')).toBeNull();
	expect(await validateSession(token)).not.toBeNull();

	expect(await changePassword(user.id, 'good-password', 'new-password')).toMatchObject({
		id: user.id
	});
	expect(await validateSession(token)).toBeNull();
	expect(await authenticate('Sam', 'good-password')).toBeNull();
	expect(await authenticate('Sam', 'new-password')).toMatchObject({ id: user.id });

	expect(await validateSession(bystanderSession.token)).not.toBeNull();
	expect(await authenticate('Eva', 'good-password')).toMatchObject({ id: bystander.id });
});

it('refuses a session when the password changed after it was checked', async () => {
	const verified = await newUser();
	await changePassword(verified.id, 'good-password', 'new-password');
	expect(await createSession(verified)).toBeNull();
});

it('saves the profile and refuses unknown languages', async () => {
	const { id } = await newUser();
	const { id: other } = await newUser('Eva');
	await renameUser(id, 'Sam B.');
	expect(await setLearningLanguage(id, 'es')).toBe(true);
	expect(await setLearningLanguage(id, 'xx')).toBe(false);

	const rows = await db.select().from(users);
	expect(rows.find((user) => user.id === id)).toMatchObject({
		name: 'Sam B.',
		learningLanguage: 'es'
	});
	expect(rows.find((user) => user.id === other)).toMatchObject({
		name: 'Eva',
		learningLanguage: null
	});
});

it('teaches a few popular languages, and explains in others too', async () => {
	const all = await listLanguages();
	expect(all.map(({ code }) => code)).toEqual(['en', 'es', 'de', 'fr', 'it', 'pl']);
	expect(all.every(({ taught }) => taught)).toBe(true);

	const { id } = await newUser();
	const spoken = { code: 'xy', name: 'Spoken', greeting: 'Xy!', position: 99, taught: false };
	await db.insert(languages).values(spoken);
	expect(await setLearningLanguage(id, 'xy')).toBe(false);
	expect(await setNativeLanguage(id, 'xy')).toBe(true);
	expect(await setNativeLanguage(id, 'xx')).toBe(false);
	await setNativeLanguage(id, 'pl');
	await db.delete(languages).where(eq(languages.code, 'xy'));
});

it('keeps a level for every language', async () => {
	const { id } = await newUser();
	expect(await getSettings(id)).toMatchObject({ level: null, teacherModel: 'opus' });
	await setLearningLanguage(id, 'es');
	await setLevel(id, 'es', 'A1');
	await setLevel(id, 'es', 'B1');
	await setLearningLanguage(id, 'de');
	expect((await getSettings(id)).level).toBeNull();
	await setLevel(id, 'de', 'A2');
	await setLearningLanguage(id, 'es');
	expect((await getSettings(id)).level).toBe('B1');
});
