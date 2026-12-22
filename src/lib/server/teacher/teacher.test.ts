// Lessons from start to finish, with a real database and a stand-in for Claude Code.
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { closeDb, db, migrate } from '../db.ts';
import { jobFinished, lastFailure } from '../jobs.ts';
import {
	addInterests,
	currentLearner,
	describeLearner,
	listSkills,
	saveSkills,
	type Learner
} from '../learner.ts';
import { lessons, messages, users } from '../schema.ts';
import {
	createUser,
	setLearningLanguage,
	setLevel,
	setModels,
	setNativeLanguage,
	setTeacherStyle
} from '../users.ts';
import {
	createLesson,
	findLesson,
	forgetInstructions,
	getLesson,
	getOpening,
	listLessons,
	listMessages
} from './lessons.ts';
import {
	ensureOpening,
	lessonJob,
	openingJob,
	sendMessage,
	startReply,
	startReview
} from './teacher.ts';

const HOUR = 60 * 60_000;

async function newLearner(username = 'Sam'): Promise<Learner> {
	const user = await createUser(username, 'good-password');
	if (!user) throw new Error('username taken');
	await setLearningLanguage(user.id, 'es');
	await setNativeLanguage(user.id, 'pl');
	await setLevel(user.id, 'es', 'A1');
	return learnerOf(user.id);
}

async function learnerOf(userId: string) {
	const learner = await currentLearner(userId);
	if (!learner) throw new Error('settings are not filled in');
	return learner;
}

async function greet({ courseId }: Learner) {
	await ensureOpening(courseId);
	await jobFinished(openingJob(courseId));
}

async function newLesson(learner: Learner, text = 'the time, please') {
	const { id } = await createLesson(learner.courseId);
	await send(id, text);
	return id;
}

async function send(lessonId: string, text: string) {
	await sendMessage(lessonId, text);
	await jobFinished(lessonJob(lessonId));
}

beforeAll(async () => {
	if (process.env.PGHOST !== 'test-db') throw new Error('Run the tests with compose.dev.yaml');
	await migrate();
});
beforeEach(async () => {
	await db.delete(users);
});
afterAll(closeDb);

it('knows a learner only once the settings are filled in', async () => {
	const user = await createUser('Eva', 'good-password');
	expect(await currentLearner(user?.id ?? '')).toBeNull();
	expect(await newLearner()).toMatchObject({
		level: 'A1',
		learning: { name: 'Spanish' },
		native: { name: 'Polish' }
	});
});

it('saves a lesson with its title, messages and corrections', async () => {
	const learner = await newLearner();
	await greet(learner);
	const id = await newLesson(learner, 'son la una');
	expect(await getLesson(id)).toMatchObject({ title: 'A lesson' });

	const conversation = await listMessages(id);
	expect(conversation.map(({ author }) => author)).toEqual(['teacher', 'learner', 'teacher']);
	expect(conversation[0]?.text).toBe('**Hola**, what shall we do?');
	expect(conversation[1]?.corrections).toEqual([
		{ wrong: 'son la una', right: 'es la una', why: 'One hour.' }
	]);
	expect(await describeLearner(learner)).toContain('"son la una", should be "es la una"');
});

it('tells the teacher how the lesson began, and later only what is new', async () => {
	const learner = await newLearner();
	await greet(learner);
	const id = await newLesson(learner, 'the time [debug]');
	const { claudeSession } = await getLesson(id);
	await send(id, 'Hola [debug]');
	const [, , first, , second] = (await listMessages(id)).map(({ text }) => text);
	expect(JSON.parse(first ?? '').prompt).toContain('Teacher: **Hola**, what shall we do?');
	expect(JSON.parse(first ?? '').prompt).toContain('writes]\n\nthe time [debug]');
	const { prompt, args } = JSON.parse(second ?? '');
	expect(prompt).toBe('<message>\nHola [debug]\n</message>');
	expect(args).toContain(claudeSession);
});

it('goes on when the session is gone, from the saved messages', async () => {
	const id = await newLesson(await newLearner());
	await db
		.update(lessons)
		.set({ claudeSession: '00000000-0000-4000-8000-000000000000' })
		.where(eq(lessons.id, id));
	await send(id, 'Hola [debug]');
	const reply = (await listMessages(id)).at(-1)?.text ?? '';
	const { prompt } = JSON.parse(reply);
	expect(prompt).toContain('Teacher: **Hola** <b>there</b>');
	expect(prompt).toContain('[The learner now writes]\n\nHola [debug]');
	expect((await getLesson(id)).title).toBe('A lesson');
});

it('accepts one message at a time', async () => {
	const id = await newLesson(await newLearner());
	expect(await Promise.all([sendMessage(id, 'uno'), sendMessage(id, 'dos')])).toEqual([true, false]);
	await jobFinished(lessonJob(id));
	expect(await listMessages(id)).toHaveLength(4);
});

it('keeps an unanswered message, so that it can be tried again', async () => {
	const log = vi.spyOn(console, 'error').mockImplementation(() => {});
	const learner = await newLearner();
	const id = await newLesson(learner);
	await setModels(learner.userId, 'no-such-model', 'sonnet');
	await send(id, 'Hola');
	expect(lastFailure(lessonJob(id))).toContain('Settings');
	expect((await listMessages(id)).at(-1)).toMatchObject({ author: 'learner', text: 'Hola' });

	await setModels(learner.userId, 'opus', 'sonnet');
	startReply(id);
	await jobFinished(lessonJob(id));
	expect(lastFailure(lessonJob(id))).toBeNull();
	expect((await listMessages(id)).at(-1)?.author).toBe('teacher');
	log.mockRestore();
});

it('learns from a finished lesson and prepares the next one', async () => {
	const learner = await newLearner();
	const id = await newLesson(learner);
	await send(id, 'son la una');
	startReview(id, learner.courseId);
	await jobFinished(lessonJob(id));
	await jobFinished(openingJob(learner.courseId));

	expect((await getLesson(id)).summary).toBe('You can say what time it is.');
	expect(await listSkills(learner.courseId)).toMatchObject([
		{ name: 'Telling the time', mastery: 'weak' }
	]);
	const after = await learnerOf(learner.userId);
	expect(after.interests).toBe('climbing');
	expect((await getOpening(learner.courseId))?.ideas).toEqual(['Telling the time', 'Food']);
	expect(await describeLearner(after)).toContain('Telling the time: Says "son la una"');
});

it('reviews a lesson that was left without finishing, once', async () => {
	const learner = await newLearner();
	const left = await newLesson(learner);
	const fresh = await newLesson(learner);
	await db
		.update(messages)
		.set({ createdAt: new Date(Date.now() - HOUR) })
		.where(eq(messages.lessonId, left));

	await greet(learner);
	const { reviewedUpTo } = await getLesson(left);
	expect(reviewedUpTo).not.toBeNull();
	expect((await getLesson(fresh)).reviewedUpTo).toBeNull();

	await db.update(lessons).set({ summary: 'kept' }).where(eq(lessons.id, left));
	await greet(learner);
	expect((await getLesson(left)).summary).toBe('kept');
});

it('uses an opening once', async () => {
	const learner = await newLearner();
	await greet(learner);
	const { id } = await createLesson(learner.courseId);
	expect(await listMessages(id)).toHaveLength(1);
	expect(await getOpening(learner.courseId)).toBeNull();
	const { id: next } = await createLesson(learner.courseId);
	expect(await listMessages(next)).toEqual([]);
});

it('follows changed settings, also in a lesson that has begun', async () => {
	const learner = await newLearner();
	const other = await newLearner('Eva');
	await greet(other);
	const id = await newLesson(learner);
	await greet(learner);
	await setTeacherStyle(learner.userId, 'cheeky');
	await forgetInstructions(learner.userId);
	expect(await getOpening(learner.courseId)).toBeNull();
	expect(await getOpening(other.courseId)).not.toBeNull();

	await send(id, 'Hola [debug]');
	const { args, prompt } = JSON.parse((await listMessages(id)).at(-1)?.text ?? '');
	expect(args.join(' ')).toContain('You are cheeky');
	expect(prompt).toContain('Learner: the time, please');
});

it('shows lessons to their owner only, the latest used first', async () => {
	const sam = await newLearner();
	const eva = await newLearner('Eva');
	const first = await newLesson(sam);
	const second = await newLesson(sam);
	await send(first, 'Hola');
	expect((await listLessons(sam.courseId)).map(({ id }) => id)).toEqual([first, second]);
	expect(await listLessons(eva.courseId)).toEqual([]);
	expect(await findLesson(sam.userId, first)).toMatchObject({ id: first });
	expect(await findLesson(eva.userId, first)).toBeNull();
	expect(await findLesson(sam.userId, 'not-an-id')).toBeNull();
});

it('updates a skill instead of adding it again', async () => {
	const { courseId } = await newLearner();
	await saveSkills(courseId, [{ name: 'Past tense', mastery: 'weak', note: 'a' }]);
	await saveSkills(courseId, [{ name: 'past tense', mastery: 'known', note: 'b' }]);
	expect(await listSkills(courseId)).toEqual([{ name: 'Past tense', mastery: 'known', note: 'b' }]);
});

it('adds only new interests, and only while there is room', async () => {
	const { userId } = await newLearner();
	await addInterests(userId, ['cooking', 'Cooking', ' ', 'jazz\nmusic', 'x'.repeat(1000)]);
	expect((await learnerOf(userId)).interests).toBe('cooking\njazz music');
});
