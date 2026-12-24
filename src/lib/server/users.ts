import { and, eq, sql } from 'drizzle-orm';
import type { CardDesign } from '../card-designs.ts';
import type { Speed } from '../speech.ts';
import { usernameKey } from '../validation.ts';
import { db } from './db.ts';
import type { Level } from '../levels.ts';
import type { TeacherStyle } from '../teacher-styles.ts';
import { hashPassword, verifyPassword } from './password.ts';
import { courses, languages, sessions, users } from './schema.ts';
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

/** The person with the first account: whoever has set up the app. */
export async function getOwner() {
	const [owner] = await db
		.select({ id: users.id, name: users.name })
		.from(users)
		.orderBy(users.id)
		.limit(1);
	return owner ?? null;
}

export const renameUser = (id: string, name: string) =>
	db.update(users).set({ name }).where(eq(users.id, id));

/** Returns false when the language does not exist or cannot be learned here. */
export async function setLearningLanguage(id: string, code: string) {
	const language = await findLanguage(code);
	if (!language?.taught) return false;
	await db.update(users).set({ learningLanguage: code }).where(eq(users.id, id));
	return true;
}

/** Returns false when the language does not exist. */
export async function setNativeLanguage(id: string, code: string) {
	if (!(await findLanguage(code))) return false;
	await db.update(users).set({ nativeLanguage: code }).where(eq(users.id, id));
	return true;
}

/** Every language has a level of its own. On another one, the path starts from its first open unit. */
export const setLevel = (userId: string, language: string, level: Level) =>
	db
		.insert(courses)
		.values({ userId, language, level })
		.onConflictDoUpdate({
			target: [courses.userId, courses.language],
			set: { level, unit: sql`case when ${courses.level} = excluded.level then ${courses.unit} end` }
		});

export const setInterests = (id: string, interests: string) =>
	db.update(users).set({ interests }).where(eq(users.id, id));

export const setTeacherStyle = (id: string, teacherStyle: TeacherStyle) =>
	db.update(users).set({ teacherStyle }).where(eq(users.id, id));

export type CorrectionSettings = Pick<
	typeof users.$inferSelect,
	'correctsInWriting' | 'correctsAloud' | 'correctsPronunciation'
>;

export async function getCorrectionSettings(id: string): Promise<CorrectionSettings> {
	const [settings] = await db
		.select({
			correctsInWriting: users.correctsInWriting,
			correctsAloud: users.correctsAloud,
			correctsPronunciation: users.correctsPronunciation
		})
		.from(users)
		.where(eq(users.id, id));
	if (!settings) throw new Error('This user does not exist');
	return settings;
}

export const setCorrectionSettings = (id: string, settings: Partial<CorrectionSettings>) =>
	db.update(users).set(settings).where(eq(users.id, id));

export async function getListeningSpeed(id: string) {
	const [user] = await db.select({ speed: users.listeningSpeed }).from(users).where(eq(users.id, id));
	return user?.speed ?? 100;
}

export const setListeningSpeed = (id: string, listeningSpeed: Speed) =>
	db.update(users).set({ listeningSpeed }).where(eq(users.id, id));

export type WordSettings = Pick<
	typeof users.$inferSelect,
	'cardDirection' | 'newPerDay' | 'reviewsPerDay' | 'retention'
>;

export const setWordSettings = (id: string, settings: Partial<WordSettings>) =>
	db.update(users).set(settings).where(eq(users.id, id));

export type PracticeSettings = Pick<
	typeof users.$inferSelect,
	'answerMode' | 'strictAccents' | 'roundLength' | 'unwantedKinds'
>;

export async function getPracticeSettings(id: string): Promise<PracticeSettings> {
	const [settings] = await db
		.select({
			answerMode: users.answerMode,
			strictAccents: users.strictAccents,
			roundLength: users.roundLength,
			unwantedKinds: users.unwantedKinds
		})
		.from(users)
		.where(eq(users.id, id));
	if (!settings) throw new Error('This user does not exist');
	return settings;
}

export const setPracticeSettings = (id: string, settings: Partial<PracticeSettings>) =>
	db.update(users).set(settings).where(eq(users.id, id));

export const setCardDesign = (id: string, cardDesign: CardDesign) =>
	db.update(users).set({ cardDesign }).where(eq(users.id, id));

export const setModels = (id: string, teacherModel: string, helperModel: string) =>
	db.update(users).set({ teacherModel, helperModel }).where(eq(users.id, id));

export const isUser = async (id: string) => (await db.$count(users, eq(users.id, id))) > 0;

export async function getSettings(id: string) {
	const [settings] = await db
		.select({
			username: users.username,
			name: users.name,
			learningLanguage: users.learningLanguage,
			nativeLanguage: users.nativeLanguage,
			level: courses.level,
			interests: users.interests,
			teacherStyle: users.teacherStyle,
			teacherModel: users.teacherModel,
			helperModel: users.helperModel,
			searchesWeb: users.searchesWeb,
			followPath: users.followPath,
			correctsInWriting: users.correctsInWriting,
			roundLength: users.roundLength,
			newPerDay: users.newPerDay
		})
		.from(users)
		.leftJoin(
			courses,
			and(eq(courses.userId, users.id), eq(courses.language, users.learningLanguage))
		)
		.where(eq(users.id, id));
	if (!settings) throw new Error('This user does not exist');
	return settings;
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

async function findLanguage(code: string) {
	const [language] = await db.select().from(languages).where(eq(languages.code, code));
	return language;
}

export const listLanguages = () => db.select().from(languages).orderBy(languages.position);
