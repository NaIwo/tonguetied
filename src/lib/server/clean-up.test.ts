// What is deleted: by itself after a while, and because somebody wants it gone.
import { existsSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { askClaude } from './claude.ts';
import { cleanUp } from './clean-up.ts';
import { closeDb, db, migrate } from './db.ts';
import { canDeleteAccount, deleteAccount, deleteLanguage, deleteLesson, startFromZero } from './delete.ts';
import { currentJob, jobFinished } from './jobs.ts';
import { currentLearner } from './learner.ts';
import { addText } from './reading/store.ts';
import { startWriting, textJob } from './reading/writer.ts';
import { cards, courses, imports, lessons, messages, mistakes, reviews, texts, users, words } from './schema.ts';
import { lessonJob, sendMessage } from './teacher/teacher.ts';
import { createUser, getSettings, setLearningLanguage, setLevel, setModels, setNativeLanguage } from './users.ts';
import { addWords, findWord } from './words/store.ts';

const DAY = 24 * 60 * 60_000;
const PASSWORD = 'good-password';
const SESSIONS = ['a', 'b', 'c'].map((letter) => `${letter.repeat(8)}-0000-4000-8000-000000000000`);

const home = mkdtempSync(join(tmpdir(), 'claude-config-'));
const before = process.env.CLAUDE_CONFIG_DIR;
let folder = '';

function keepSession(id: string, daysAgo = 0) {
	const file = join(folder, `${id}.jsonl`);
	writeFileSync(file, '{}');
	const at = new Date(Date.now() - daysAgo * DAY);
	utimesSync(file, at, at);
}
const sessionsLeft = () => readdirSync(folder).sort();

async function newLearner(username: string, language = 'es') {
	const user = await createUser(username, PASSWORD);
	await setNativeLanguage(user!.id, 'pl');
	return learn(user!.id, language);
}

async function learn(userId: string, language: string) {
	await setLearningLanguage(userId, language);
	await setLevel(userId, language, 'A1');
	return (await currentLearner(userId))!;
}

async function addLesson(courseId: string, claudeSession: string) {
	const [lesson] = await db.insert(lessons).values({ courseId, claudeSession }).returning();
	const [message] = await db
		.insert(messages)
		.values({ lessonId: lesson!.id, author: 'learner', text: 'Hola' })
		.returning();
	const mistake = { courseId, messageId: message!.id, wrong: 'a', right: 'b', why: 'c' };
	await db.insert(mistakes).values(mistake);
	keepSession(claudeSession);
	return lesson!.id;
}

beforeAll(async () => {
	if (process.env.PGHOST !== 'test-db' && !process.env.PGDATABASE?.startsWith('test_'))
		throw new Error('Run the tests with compose.dev.yaml');
	await migrate();
	process.env.CLAUDE_CONFIG_DIR = home;
	const path = join(realpathSync(tmpdir()), 'tonguetied-claude');
	folder = join(home, 'projects', path.replace(/[^a-zA-Z0-9]/g, '-'));
});
beforeEach(async () => {
	await db.delete(users);
	rmSync(folder, { recursive: true, force: true });
	mkdirSync(folder, { recursive: true });
});
afterAll(async () => {
	if (before === undefined) delete process.env.CLAUDE_CONFIG_DIR;
	else process.env.CLAUDE_CONFIG_DIR = before;
	rmSync(home, { recursive: true, force: true });
	await closeDb();
});

it('lets go of what nobody can use any more', async () => {
	const sam = await newLearner('Sam');
	const { courseId } = sam;
	const [word] = await addWords(sam, [{ term: 'uno', meaning: 'jeden' }]);
	const [card] = await db
		.insert(cards)
		.values({ wordId: word!.id!, direction: 'produce' })
		.onConflictDoUpdate({ target: [cards.wordId, cards.direction], set: { reps: 1 } })
		.returning();
	const undoable = {
		...{ state: 'new' as const, interval: 0, stability: null, difficulty: null, step: 0, reps: 0, lapses: 0 },
		...{ due: new Date().toISOString(), lastReview: null }
	};
	const review = { cardId: card!.id, rating: 3, state: 'new' as const, interval: 0, before: undoable };
	await db.insert(reviews).values([
		{ ...review, at: new Date(Date.now() - 3 * DAY) },
		{ ...review, at: new Date(Date.now() - DAY) }
	]);
	await db.insert(imports).values({
		...{ courseId, name: 'deck.apkg', createdAt: new Date(Date.now() - 6 * DAY) },
		...{ summary: {} as never, content: {} as never }
	});
	await addLesson(courseId, SESSIONS[0]!);
	await addLesson(courseId, SESSIONS[1]!);
	keepSession(SESSIONS[0]!, 31);
	keepSession(SESSIONS[1]!, 29);
	// No lesson goes on with it.
	keepSession(SESSIONS[2]!, 1);
	writeFileSync(join(folder, 'settings.jsonl'), '');
	utimesSync(join(folder, 'settings.jsonl'), 0, 0);

	await cleanUp();
	const kept = await db.select({ before: reviews.before }).from(reviews).orderBy(reviews.at);
	expect(kept).toEqual([{ before: null }, { before: undoable }]);
	expect(await db.$count(imports)).toBe(1);
	expect(sessionsLeft()).toEqual([`${SESSIONS[1]}.jsonl`, 'settings.jsonl']);

	await cleanUp(Date.now() + 2 * DAY);
	expect(await db.$count(imports)).toBe(0);
});

it('deletes a lesson with its mistakes and its session, but keeps the words', async () => {
	const { courseId } = await newLearner('Sam');
	const lesson = await addLesson(courseId, SESSIONS[0]!);
	const other = await addLesson(courseId, SESSIONS[1]!);
	const [word] = await db
		.insert(words)
		.values({ courseId, term: 'uno', key: 'uno', lessonId: lesson })
		.returning();
	await deleteLesson(lesson);
	expect((await db.select().from(lessons)).map(({ id }) => id)).toEqual([other]);
	expect(await db.$count(mistakes)).toBe(1);
	expect(await findWord(courseId, word!.id)).not.toBeNull();
	expect(sessionsLeft()).toEqual([`${SESSIONS[1]}.jsonl`]);
});

it('deletes a language, and goes on with another one if there is one', async () => {
	const { userId, courseId } = await newLearner('Sam');
	await addLesson(courseId, SESSIONS[0]!);
	const french = await learn(userId, 'fr');
	await addLesson(french.courseId, SESSIONS[1]!);
	const eva = await newLearner('Eva', 'fr');

	await deleteLanguage(userId, 'fr');
	expect(await currentLearner(userId)).toMatchObject({ courseId, learning: { code: 'es' } });
	expect(sessionsLeft()).toEqual([`${SESSIONS[0]}.jsonl`]);
	// Again, as from a page that was left open.
	await deleteLanguage(userId, 'fr');
	await deleteLanguage(userId, 'es');
	expect(await getSettings(userId)).toMatchObject({ learningLanguage: null, nativeLanguage: 'pl' });
	expect((await db.select({ id: courses.id }).from(courses)).map(({ id }) => id)).toEqual([eva.courseId]);
});

it('starts a language from zero, and touches nothing else', async () => {
	const { userId, courseId } = await newLearner('Sam');
	await addLesson(courseId, SESSIONS[0]!);
	await db.insert(words).values({ courseId, term: 'uno', key: 'uno' });
	const french = await learn(userId, 'fr');
	await addLesson(french.courseId, SESSIONS[1]!);
	const eva = await newLearner('Eva', 'fr');

	await startFromZero(userId, 'fr');
	expect(await getSettings(userId)).toMatchObject({ learningLanguage: 'fr', level: null });
	expect(await currentLearner(userId)).toBeNull();
	expect(sessionsLeft()).toEqual([`${SESSIONS[0]}.jsonl`]);
	expect((await db.select().from(words)).map((word) => word.courseId)).toEqual([courseId]);
	// Again, as from a page that was left open.
	await startFromZero(userId, 'fr');
	expect(await db.$count(courses, eq(courses.id, eva.courseId))).toBe(1);

	const again = await learn(userId, 'fr');
	expect(again.courseId).not.toBe(french.courseId);
	expect(await db.$count(lessons, eq(lessons.courseId, again.courseId))).toBe(0);
});

it('deletes an account with everything in it, and the first one only when it is alone', async () => {
	const owner = await newLearner('Sam');
	const eva = await newLearner('Eva');
	await addLesson(owner.courseId, SESSIONS[0]!);
	await addLesson(eva.courseId, SESSIONS[1]!);
	expect(await canDeleteAccount(owner.userId)).toBe(false);
	expect(await canDeleteAccount(eva.userId)).toBe(true);

	expect(await deleteAccount(eva.userId, 'wrong-password')).toBe(false);
	expect(await db.$count(users)).toBe(2);
	writeFileSync(join(home, '.credentials.json'), '{}');
	expect(await deleteAccount(eva.userId, PASSWORD)).toBe(true);
	expect(existsSync(join(home, '.credentials.json'))).toBe(true);
	expect(await db.$count(users, eq(users.id, eva.userId))).toBe(0);
	expect(await db.$count(lessons)).toBe(1);
	expect(sessionsLeft()).toEqual([`${SESSIONS[0]}.jsonl`]);
	expect(await canDeleteAccount(owner.userId)).toBe(true);

	// With the last one goes Claude's account, and every session.
	const credentials = join(home, '.credentials.json');
	writeFileSync(credentials, '{}');
	keepSession(SESSIONS[2]!);
	expect(await deleteAccount(owner.userId, 'wrong-password')).toBe(false);
	expect(existsSync(credentials)).toBe(true);
	expect(await deleteAccount(owner.userId, PASSWORD)).toBe(true);
	expect(await db.$count(users)).toBe(0);
	expect(existsSync(credentials)).toBe(false);
	expect(sessionsLeft()).toEqual([]);
});

/** Has the teacher write for a minute in a lesson, with a session of its own already kept. */
async function writeSlowly({ userId, courseId }: { userId: string; courseId: string }) {
	await setModels(userId, 'slow', 'sonnet');
	const [lesson] = await db.insert(lessons).values({ courseId }).returning();
	await sendMessage(lesson!.id, 'Hola');
	await vi.waitFor(() => expect(sessionsLeft().length).toBeGreaterThan(0), 10_000);
	return lesson!.id;
}

it('ends what the teacher is writing when the lesson is deleted, and nothing else', async () => {
	const said = vi.spyOn(console, 'error').mockImplementation(() => {});
	const sam = await newLearner('Sam');
	const lesson = await writeSlowly(sam);
	const [theirs] = sessionsLeft();
	const other = await writeSlowly(await newLearner('Eva'));
	await vi.waitFor(() => expect(sessionsLeft()).toHaveLength(2), 10_000);
	await deleteLesson(lesson);
	expect(currentJob(lessonJob(lesson))).toBeNull();
	expect(sessionsLeft()).toHaveLength(1);
	expect(sessionsLeft()).not.toContain(theirs);
	expect(currentJob(lessonJob(other))).not.toBeNull();
	// Nothing begins for it any more, but for them it does.
	const request = { user: sam.userId, task: 'x', model: 'opus', effort: 'low', system: '', prompt: '' } as const;
	await expect(askClaude({ ...request, belongsTo: [lesson] })).rejects.toThrow('deleted');
	expect((await askClaude({ ...request, once: true })).text).toBeTruthy();
	await deleteLesson(other);
	said.mockRestore();
});

it('ends whatever is being written for a language that starts from zero', async () => {
	const said = vi.spyOn(console, 'error').mockImplementation(() => {});
	const { userId, courseId } = await newLearner('Sam');
	await setModels(userId, 'slow', 'sonnet');
	const request = { about: 'cats', length: 'short' } as const;
	const id = await addText(courseId, request);
	startWriting({ id, courseId, request, unit: null });
	await startFromZero(userId, 'es');
	// By itself it would go on for a minute.
	await jobFinished(textJob(id));
	expect(currentJob(textJob(id))).toBeNull();
	expect(await db.$count(texts)).toBe(0);
	said.mockRestore();
});

it('leaves nothing of an account that is deleted while Claude writes for it, or was about to', async () => {
	const said = vi.spyOn(console, 'error').mockImplementation(() => {});
	const sam = await newLearner('Sam');
	const lessons = [await writeSlowly(sam), await writeSlowly(sam), await writeSlowly(sam)];
	expect(await deleteAccount(sam.userId, PASSWORD)).toBe(true);
	expect(lessons.every((id) => !currentJob(lessonJob(id)))).toBe(true);
	await new Promise((resolve) => setTimeout(resolve, 300));
	expect(sessionsLeft()).toEqual([]);
	said.mockRestore();
});

it('goes on writing for somebody whose account could not be deleted', async () => {
	const { userId } = await newLearner('Sam');
	const remove = vi.spyOn(db, 'delete').mockImplementationOnce(() => {
		throw new Error('no database');
	});
	await expect(deleteAccount(userId, PASSWORD)).rejects.toThrow('no database');
	remove.mockRestore();
	const request = { user: userId, task: 'x', model: 'opus', effort: 'low', system: '', prompt: '' } as const;
	expect((await askClaude({ ...request, once: true })).text).toBeTruthy();
});
