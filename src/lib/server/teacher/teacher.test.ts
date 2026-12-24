// Lessons from start to finish, with a real database and a stand-in for Claude Code.
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { findUnit } from '../../path.ts';
import { listBegun } from '../begun.ts';
import { clockIn } from '../day.ts';
import { closeDb, db, migrate } from '../db.ts';
import { currentJob, jobFinished, lastFailure } from '../jobs.ts';
import {
	changeSettings,
	currentLearner,
	describeLearner,
	describeRecords,
	listOpenMistakes,
	listSkills,
	savePerson,
	saveSkills,
	setSearchesWeb,
	type Learner
} from '../learner.ts';
import { askForGuide } from '../learn/writer.ts';
import { getPath, setFollowPath, setUnitState, startPathAgain } from '../path.ts';
import { canDos, courses, guides, lessons, messages, mistakes, users } from '../schema.ts';
import {
	createUser,
	setInterests,
	setLearningLanguage,
	setLevel,
	setModels,
	setNativeLanguage,
	setTeacherStyle
} from '../users.ts';
import { getProposal, saveProposal } from '../words/writer.ts';
import { addAside, asideJob, listAsides, removeAside, startAside } from './asides.ts';
import {
	createLesson,
	findLesson,
	getLesson,
	dropIdea,
	getOpening,
	isEnded,
	listMessages,
	needsReview,
	saveOpening,
	titleOf
} from './lessons.ts';
import {
	beginLesson,
	ensureOpening,
	lessonJob,
	openingJob,
	sendMessage,
	startLesson,
	startOpening,
	startReply,
	startReview,
	talkAbout
} from './teacher.ts';
import { describeTopic, readTopic, type Topic } from './topics.ts';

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

/** What the fake writes for a unit, for whoever has been shown its phrases. */
const GREETING = 'You meet a friend. Say hello: **Ho…**';

async function greet(learner: Learner) {
	await ensureOpening(learner);
	await jobFinished(openingJob(learner.courseId));
}

async function newLesson(learner: Learner, text = 'the time, please') {
	const { id } = await createLesson(learner.courseId);
	await send(id, text);
	return id;
}

/** As if nobody had written in the lesson for an hour. */
const leave = (lessonId: string) =>
	db
		.update(messages)
		.set({ createdAt: new Date(Date.now() - HOUR) })
		.where(eq(messages.lessonId, lessonId));

async function send(lessonId: string, text: string) {
	await sendMessage(lessonId, text);
	await jobFinished(lessonJob(lessonId));
}

beforeAll(async () => {
	if (process.env.PGHOST !== 'test-db' && !process.env.PGDATABASE?.startsWith('test_'))
		throw new Error('Run the tests with compose.dev.yaml');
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
	expect(conversation[0]?.text).toBe(GREETING);
	expect(conversation[1]?.corrections).toEqual([
		{ wrong: 'son la una', right: 'es la una', why: 'One hour.\nNot two.', isHeld: false }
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
	expect(JSON.parse(first ?? '').prompt).toContain(`Teacher: ${GREETING}`);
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
	await setInterests(learner.userId, 'chess');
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
	expect(after).toMatchObject({ interests: 'climbing', gender: 'feminine' });
	// In a guided lesson there is nothing to choose. Without the path there is.
	expect(await getOpening(learner.courseId)).toEqual({ greeting: GREETING, ideas: [] });
	await setFollowPath(learner.userId, false);
	await greet(await learnerOf(learner.userId));
	expect((await getOpening(learner.courseId))?.ideas).toEqual(['Telling the time', 'Food']);
	expect(await describeLearner(after)).toContain('Telling the time: Says "son la una"');
	expect(await describeLearner(after)).toContain('Left for next time: Quarter hours.');
});

it('reviews a lesson that was left without finishing, once', async () => {
	const learner = await newLearner();
	const left = await newLesson(learner);
	const fresh = await newLesson(learner);
	await leave(left);

	startOpening(learner.courseId);
	await jobFinished(openingJob(learner.courseId));
	const { reviewedUpTo } = await getLesson(left);
	expect(reviewedUpTo).not.toBeNull();
	expect((await getLesson(fresh)).reviewedUpTo).toBeNull();

	await db.update(lessons).set({ summary: 'kept' }).where(eq(lessons.id, left));
	await greet(learner);
	expect((await getLesson(left)).summary).toBe('kept');
});

it('lets them go on with a lesson they have only left, until they end it', async () => {
	const learner = await newLearner();
	const { courseId } = learner;
	const id = await newLesson(learner);
	await leave(id);
	const state = async () => {
		const [lesson, conversation] = [await getLesson(id), await listMessages(id)];
		const [begun] = await listBegun(learner, clockIn('UTC'), 'lesson');
		return [begun?.state.is, isEnded(lesson, conversation), needsReview(lesson, conversation)];
	};
	/** Whether it has been reviewed again. */
	const comeBack = async () => {
		await db.update(lessons).set({ summary: 'kept' }).where(eq(lessons.id, id));
		await db.update(courses).set({ opening: null }).where(eq(courses.id, courseId));
		await greet(learner);
		return (await getLesson(id)).summary !== 'kept';
	};
	expect(await comeBack()).toBe(true);
	expect(await state()).toEqual(['begun', false, false]);
	expect(await comeBack()).toBe(false);

	await send(id, 'son las dos');
	await leave(id);
	expect(await comeBack()).toBe(true);
	expect(await comeBack()).toBe(false);
	expect(await state()).toEqual(['begun', false, false]);

	// Nothing new was said, so there is nothing to pay for.
	startReview(id, courseId);
	await jobFinished(lessonJob(id));
	expect(await state()).toEqual(['done', true, false]);
	expect((await getLesson(id)).summary).toBe('kept');
});

it('does not try to review a lesson over and over when that fails', async () => {
	const log = vi.spyOn(console, 'error').mockImplementation(() => {});
	const learner = await newLearner();
	const left = await newLesson(learner);
	await leave(left);
	await setModels(learner.userId, 'opus', 'no-reviews');
	await greet(learner);
	expect(lastFailure(lessonJob(left))).not.toBeNull();
	expect(await getOpening(learner.courseId)).not.toBeNull();

	await ensureOpening(learner);
	expect(currentJob(openingJob(learner.courseId))).toBeNull();
	log.mockRestore();
});

it('writes no opening while they are in a lesson, and one after all that were left', async () => {
	const learner = await newLearner();
	const lessons = [await newLesson(learner)];
	await greet(learner);
	expect(await getOpening(learner.courseId)).toBeNull();
	for (let more = 0; more < 4; more++) lessons.push(await newLesson(learner));
	for (const id of lessons) await leave(id);
	await greet(learner);
	for (const id of lessons) expect((await getLesson(id)).summary).not.toBeNull();
	const opening = await getOpening(learner.courseId);
	expect(opening).not.toBeNull();

	// Nothing new in it, so what is ready stays.
	const kept = { ...opening!, greeting: 'kept' };
	await saveOpening(learner.courseId, kept);
	startReview(lessons[0]!, learner.courseId);
	await jobFinished(lessonJob(lessons[0]!));
	expect(currentJob(openingJob(learner.courseId))).toBeNull();
	expect(await getOpening(learner.courseId)).toEqual(kept);
});

it('makes one lesson of the same message sent twice', async () => {
	const { courseId } = await newLearner();
	const twice = await Promise.all([startLesson(courseId, 'Hola'), startLesson(courseId, 'Hola')]);
	expect(twice[0]).toBe(twice[1]);
	expect(await startLesson(courseId, 'Hola')).toBe(twice[0]);
	const other = await startLesson(courseId, 'Buenas');
	expect(other).not.toBe(twice[0]);
	for (const id of [other, twice[0]!]) await jobFinished(lessonJob(id));
	expect((await listMessages(twice[0]!)).filter(({ text }) => text === 'Hola')).toHaveLength(1);
});

it('leaves the greeting for the unit when a lesson is about something else', async () => {
	const learner = await newLearner();
	await greet(learner);
	const id = await startLesson(learner.courseId, 'Football');
	await jobFinished(lessonJob(id));
	expect((await listMessages(id)).map(({ author }) => author)).toEqual(['learner', 'teacher']);
	expect(await getOpening(learner.courseId)).not.toBeNull();
	await dropIdea(learner.courseId, 'Food');
	expect((await getOpening(learner.courseId))?.ideas).not.toContain('Food');
});

it('uses an opening once', async () => {
	const learner = await newLearner();
	await greet(learner);
	const { id } = await createLesson(learner.courseId);
	expect(await listMessages(id)).toHaveLength(1);
	expect(await getOpening(learner.courseId)).toBeNull();
	// Pressed again, it is the one that waits for an answer.
	expect((await createLesson(learner.courseId)).id).toBe(id);
	await send(id, 'Hola');
	const { id: next } = await createLesson(learner.courseId);
	expect(await listMessages(next)).toEqual([]);
});

it('follows changed settings, also in a lesson that has begun', async () => {
	const learner = await newLearner();
	const other = await newLearner('Eva');
	await greet(other);
	const id = await newLesson(learner);
	await greet(learner);
	await changeSettings(learner.userId, () => setTeacherStyle(learner.userId, 'cheeky'));
	expect(await getOpening(learner.courseId)).toBeNull();
	expect(await getOpening(other.courseId)).not.toBeNull();

	await send(id, 'Hola [debug]');
	const { args, prompt } = JSON.parse((await listMessages(id)).at(-1)?.text ?? '');
	expect(args.join(' ')).toContain('You are cheeky');
	expect(prompt).toContain('Learner: the time, please');
});

it('drops nothing when no setting changes, and only what is about the changed language', async () => {
	const learner = await newLearner();
	const { userId } = learner;
	const lesson = await newLesson(learner);
	await setLearningLanguage(userId, 'fr');
	await setLevel(userId, 'fr', 'A1');
	const french = await learnerOf(userId);
	const opening = { greeting: 'Hi', ideas: [] };
	const isReady = async () =>
		Promise.all([learner, french].map(async (one) => Boolean(await getOpening(one.courseId))));
	const prepare = async () => {
		for (const { courseId } of [learner, french]) await saveOpening(courseId, opening);
	};
	await prepare();
	await changeSettings(userId, async () => {
		await setLearningLanguage(userId, 'es');
		await setTeacherStyle(userId, learner.teacherStyle);
		await setInterests(userId, learner.interests);
		await setLevel(userId, 'es', 'A1');
	});
	expect(await isReady()).toEqual([true, true]);
	expect((await getLesson(lesson)).claudeSession).not.toBeNull();

	await changeSettings(userId, () => setLevel(userId, 'es', 'A2'));
	expect(await isReady()).toEqual([false, true]);
	expect((await getLesson(lesson)).claudeSession).toBeNull();
	await prepare();
	await saveProposal(learner.courseId, { id: 'one', topic: 'Food', words: [] });
	await changeSettings(userId, () => setInterests(userId, 'chess'));
	expect(await isReady()).toEqual([false, false]);
	expect((await getProposal(learner.courseId)).proposal).not.toBeNull();
	await changeSettings(userId, () => setNativeLanguage(userId, 'de'));
	expect((await getProposal(learner.courseId)).proposal).toBeNull();
});

it('follows settings changed while the teacher is writing', async () => {
	const learner = await newLearner();
	const { id } = await createLesson(learner.courseId);
	await setModels(learner.userId, 'half-a-second', 'sonnet');
	await sendMessage(id, 'Hola');
	await new Promise((resolve) => setTimeout(resolve, 200));
	await changeSettings(learner.userId, () => setTeacherStyle(learner.userId, 'cheeky'));
	await jobFinished(lessonJob(id));
	expect(await listMessages(id)).toHaveLength(2);
	expect((await getLesson(id)).claudeSession).toBeNull();
});

it('puts a correction under the message with the mistake', async () => {
	const log = vi.spyOn(console, 'error').mockImplementation(() => {});
	const learner = await newLearner();
	await setModels(learner.userId, 'crash', 'sonnet');
	const id = await newLesson(learner, 'son la una');
	await setModels(learner.userId, 'opus', 'sonnet');
	await send(id, 'Hola');
	const corrected = (await listMessages(id)).map(({ corrections }) => corrections.length);
	expect(corrected).toEqual([1, 0, 0]);
	log.mockRestore();
});

it('shows lessons to their owner only', async () => {
	const sam = await newLearner();
	const eva = await newLearner('Eva');
	const first = await newLesson(sam);
	expect(await findLesson(sam.userId, first)).toMatchObject({ id: first });
	expect(await findLesson(eva.userId, first)).toBeNull();
	expect(await findLesson(sam.userId, 'not-an-id')).toBeNull();
});

it('updates a skill instead of adding it again', async () => {
	const { courseId } = await newLearner();
	await saveSkills(courseId, [{ name: 'Past tense', mastery: 'weak', note: 'a' }]);
	await saveSkills(courseId, [{ name: 'past  tense:', mastery: 'known', note: 'b' }]);
	expect(await listSkills(courseId)).toEqual([{ name: 'Past tense', mastery: 'known', note: 'b' }]);
});

it('tells a teacher the latest skills to work on, and a review the names it may need', async () => {
	const learner = await newLearner();
	const skill = (name: string, note = 'a') => ({ name, mastery: 'weak' as const, note });
	await saveSkills(learner.courseId, [skill('Telling the time', 'Says "son la una"')]);
	await saveSkills(learner.courseId, [skill('Ordering food', 'Forgets "quisiera"')]);
	await saveSkills(
		learner.courseId,
		Array.from({ length: 20 }, (_, index) => skill(`Skill ${index}`))
	);
	const count = (text: string) => text.match(/- Skill/g)?.length;
	const about = await describeLearner(learner);
	expect(count(about)).toBe(12);
	expect(about).toContain('- Skill 19: a');
	const records = await describeRecords(learner, [], 'Learner: Son la una.');
	expect(count(records)).toBe(20);
	expect(records).toContain('- Telling the time\n');
	expect(records).not.toContain('Ordering food');
});

it('adds only new interests, and only while there is room', async () => {
	const { userId } = await newLearner();
	const learn = async (interests: string[], wrongInterests: string[] = []) => {
		await savePerson(userId, { interests, wrongInterests, gender: null });
		return (await learnerOf(userId)).interests;
	};
	const long = 'x'.repeat(1000);
	expect(await learn(['cooking', 'Cooking', ' ', 'jazz\nmusic', long])).toBe('cooking\njazz music');
	expect(await learn(['art'], ['Cooking'])).toBe('jazz music\nart');
	await setInterests(userId, 'martial arts, chess');
	expect(await learn(['Chess', 'art'])).toBe('martial arts, chess\nart');
});

it('comes back to a mistake until it is put right', async () => {
	const learner = await newLearner();
	const id = await newLesson(learner, 'son la una');
	await send(id, 'Son la una y son la una');
	expect(await listOpenMistakes(learner.courseId)).toMatchObject([
		{ wrong: 'son la una', right: 'es la una', ids: [expect.any(String), expect.any(String)] }
	]);
	expect(await describeLearner(learner)).toContain('1. "son la una", should be "es la una", 2 times');

	const goOn = async (text: string) => {
		await send(id, text);
		startReview(id, learner.courseId);
		await jobFinished(lessonJob(id));
	};
	await goOn('es la una, claro');
	// Right after the correction is too early.
	expect(await listOpenMistakes(learner.courseId)).toHaveLength(1);
	await goOn('es la una, claro');
	expect(await listOpenMistakes(learner.courseId)).toEqual([]);
	expect((await listMessages(id)).flatMap(({ corrections }) => corrections)).toHaveLength(2);
});

it('puts first what goes wrong often and lately, and lets go of what is long over', async () => {
	const { courseId } = await newLearner();
	const add = (wrong: string, daysAgo: number) =>
		db.insert(mistakes).values({
			...{ courseId, wrong, right: 'b', why: 'c' },
			id: sql`uuidv7(${`-${daysAgo} days`}::interval)`
		});
	await add('once', 1);
	for (const daysAgo of [3, 5, 200]) await add('often', daysAgo);
	await add('a while ago', 60);
	await add('long ago', 200);
	const open = await listOpenMistakes(courseId);
	expect(open.map(({ wrong }) => wrong)).toEqual(['often', 'once', 'a while ago']);
	expect(open[0]).toMatchObject({ isFromLesson: false, ids: { length: 3 } });
});

it('reviews only what is new in a lesson that goes on', async () => {
	const learner = await newLearner();
	const id = await newLesson(learner, 'son la una');
	const finish = async () => {
		startReview(id, learner.courseId);
		await jobFinished(lessonJob(id));
		await jobFinished(openingJob(learner.courseId));
	};
	await finish();
	await send(id, 'gracias [debug]');
	await finish();
	const { summary } = await getLesson(id);
	expect(summary).toMatch(/\[Reviewed earlier.*\][^[]*Learner: son la una[^]*\[The lesson\]\s+Learner: gracias/);
});

it('answers questions on the side without the lesson knowing', async () => {
	const learner = await newLearner('Aside');
	const lesson = await newLesson(learner);
	const [, first] = await listMessages(lesson);
	const ask = async (question: string) => {
		const aside = await addAside(lesson, { messageId: first!.id, quote: 'Hola', question });
		startAside(lesson, aside!.id);
		await jobFinished(asideJob(lesson));
		expect(lastFailure(asideJob(lesson))).toBeNull();
		return (await listAsides(lesson)).at(-1)!;
	};
	expect(await ask('why?')).toMatchObject({ answer: 'Because **casa** is feminine.', quote: 'Hola' });
	expect(await ask('[debug] and now?')).toMatchObject({ answer: expect.stringContaining('[Asked before]\nwhy?') });
	await ask('who?');
	const { answer } = await ask('[debug] and now?');
	// It is another question after another one.
	expect(answer).toContain('[Asked before]\nwho?');
	for (const { id } of (await listAsides(lesson)).slice(2)) await removeAside(lesson, id);
	for (const part of ['the time, please', '[Marked]\nHola', '[Asked before]\nwhy?', 'casa'])
		expect(answer).toContain(part);

	await send(lesson, '[debug]');
	const reply = (await listMessages(lesson)).at(-1)!.text;
	expect(reply).not.toContain('why?');
	expect(reply).not.toContain('feminine');

	const other = await newLesson(learner);
	const [message] = await listMessages(other);
	expect(await addAside(lesson, { messageId: message!.id, quote: '', question: '?' })).toBeNull();
	const [aside] = await listAsides(lesson);
	await removeAside(other, aside!.id);
	expect(await listAsides(lesson)).toHaveLength(2);
	await removeAside(lesson, aside!.id);
	expect(await listAsides(lesson)).toHaveLength(1);
});

it('teaches for a unit and notes what they have shown in it', async () => {
	const learner = await newLearner('Unit');
	const { id } = await createLesson(learner.courseId, 'about-me');
	await send(id, '[debug] hola y adiós');
	const { args } = JSON.parse((await listMessages(id)).at(-1)!.text);
	expect(args.join('\n')).toContain('# What this lesson is for\n\nAbout me (A1)\n1. Can say their name');
	const finish = async (lesson: string) => {
		startReview(lesson, learner.courseId);
		await jobFinished(lessonJob(lesson));
		await jobFinished(openingJob(learner.courseId));
	};
	await finish(id);
	const shown = () =>
		db
			.select({ unit: canDos.unit, can: canDos.can, produced: canDos.produced })
			.from(canDos)
			.where(eq(canDos.courseId, learner.courseId));
	expect(await shown()).toEqual([{ unit: 'about-me', can: 0, produced: true }]);

	// About something else, it can still show something about the unit they are on.
	const other = await newLesson(learner, '[debug] hola y adiós');
	expect((await listMessages(other)).at(-1)?.text).not.toContain('What this lesson is for');
	await finish(other);
	expect(await shown()).toHaveLength(2);
	expect((await getLesson(other)).summary).toContain('[Can-dos]\n1. Can say hello and goodbye');

	await setFollowPath(learner.userId, false);
	const free = await newLesson(learner, '[debug] hola y adiós');
	await finish(free);
	expect((await getLesson(free)).summary).not.toContain('[Can-dos]');
});

it('takes their word for what it cannot hear', async () => {
	const learner = await newLearner('Sounds');
	const argsFor = async (unit: string) => {
		const { id } = await createLesson(learner.courseId, unit);
		await send(id, '[debug] hola');
		return JSON.parse((await listMessages(id)).at(-1)!.text).args.join('\n');
	};
	expect(await argsFor('how-it-sounds')).toMatch(/new to them \(aloud\)\n.*You cannot hear what is marked/s);
	expect(await argsFor('about-me')).not.toContain('(aloud)');
});

it('counts nothing for the path that was said before they started it again', async () => {
	const learner = await newLearner('Again');
	const { courseId } = learner;
	await setModels(learner.userId, 'opus', 'half-a-second');
	const { id: left } = await createLesson(courseId, 'first-words');
	await send(left, 'hola y adiós');
	const { id: reviewed } = await createLesson(courseId, 'about-me');
	await send(reviewed, 'hola y adiós');
	const shown = async () => {
		const { progress, begunIn } = await getPath(learner);
		return [...progress, ...begunIn];
	};
	const finish = async (lesson: string) => {
		startReview(lesson, courseId);
		await jobFinished(lessonJob(lesson));
		await jobFinished(openingJob(courseId));
	};

	// One is being reviewed right then, the other one only later.
	startReview(reviewed, courseId);
	await new Promise((resolve) => setTimeout(resolve, 250));
	await startPathAgain(courseId);
	await jobFinished(lessonJob(reviewed));
	await jobFinished(openingJob(courseId));
	expect((await getLesson(reviewed)).summary).not.toBeNull();
	await finish(left);
	expect((await getLesson(left)).summary).not.toBeNull();
	expect(await shown()).toEqual([]);

	// They may go on with an old lesson, and what they say from then on counts.
	const { id: open } = await createLesson(courseId, 'first-words');
	await send(open, 'hola y adiós');
	await startPathAgain(courseId);
	await send(open, 'Me llamo Ana');
	await finish(open);
	expect(await shown()).toEqual([]);
	await send(open, 'hola y adiós');
	await finish(open);
	expect(await shown()).toEqual([['first-words', [0]]]);
});

it('writes an opening again when the unit has changed in the meantime', async () => {
	const learner = await newLearner('Turn');
	await setModels(learner.userId, 'opus', 'half-a-second');
	await ensureOpening(learner);
	await new Promise((resolve) => setTimeout(resolve, 250));
	await setUnitState(learner.courseId, 'first-words', 'claimed');
	await jobFinished(openingJob(learner.courseId));
	expect((await getPath(learner)).unit?.id).toBe('about-me');
	expect(await getOpening(learner.courseId)).toBeNull();
	await greet(learner);
	expect(await getOpening(learner.courseId)).not.toBeNull();
});

it('begins the lesson of a unit itself', async () => {
	const learner = await newLearner('Begins');
	const unit = findUnit('first-words')!;
	const [id = '', again] = await Promise.all([beginLesson(learner, unit), beginLesson(learner, unit)]);
	expect(again).toBe(id);
	await jobFinished(lessonJob(id));
	expect((await listMessages(id)).map(({ author }) => author)).toEqual(['teacher']);
	expect(titleOf({ title: null, unit: unit.id })).toBe('First words');
	// Pressed again, it is the same one. There is nothing to review in it yet.
	expect(await beginLesson(learner, unit)).toBe(id);
	startReview(id, learner.courseId);
	await jobFinished(lessonJob(id));
	await jobFinished(openingJob(learner.courseId));
	expect((await getLesson(id)).summary).toBeNull();
	await send(id, 'Hola');
	expect((await listMessages(id)).map(({ author }) => author)).toEqual(['teacher', 'learner', 'teacher']);

	// With a greeting that is ready it costs nothing, but that one is for the current unit.
	const other = await beginLesson(learner, findUnit('numbers')!);
	expect(await getOpening(learner.courseId)).not.toBeNull();
	await jobFinished(lessonJob(other));
	await setUnitState(learner.courseId, 'first-words', 'claimed');
	await leave(id);
	await greet(learner);
	const greeted = await beginLesson(learner, findUnit('about-me')!);
	expect(currentJob(lessonJob(greeted))).toBeNull();
	expect((await listMessages(greeted)).map(({ text }) => text)).toEqual([GREETING]);
	expect(await getOpening(learner.courseId)).toBeNull();
});

it('looks things up and names the sites, unless they do not want it', async () => {
	const sam = await newLearner();
	const lesson = await newLesson(sam, 'Who won? [search]');
	const [question, answer] = await listMessages(lesson);
	expect(question!.sources).toEqual([]);
	expect(answer).toMatchObject({ text: '**Hola** <b>there</b>', sources: { length: 3 } });

	const ask = async () => {
		const aside = await addAside(lesson, { messageId: answer!.id, quote: '', question: 'Who? [search]' });
		startAside(lesson, aside!.id);
		await jobFinished(asideJob(lesson));
		return (await listAsides(lesson)).at(-1)!;
	};
	expect((await ask()).sources).toHaveLength(3);

	await setSearchesWeb(sam.userId, true);
	expect((await getLesson(lesson)).claudeSession).not.toBeNull();
	await setSearchesWeb(sam.userId, false);
	expect((await getLesson(lesson)).claudeSession).toBeNull();
	expect((await ask()).sources).toEqual([]);
	await sendMessage(lesson, 'And now? [search]');
	await jobFinished(lessonJob(lesson));
	expect((await listMessages(lesson)).at(-1)!.sources).toEqual([]);
});

const seenIn = async (id: string) => JSON.parse((await listMessages(id)).at(-1)?.text ?? '');

it('talks about what they have just finished', async () => {
	const learner = await newLearner();
	const { courseId } = learner;
	const lesson = await startLesson(courseId, 'son la una');
	await jobFinished(lessonJob(lesson));
	await saveOpening(courseId, { greeting: 'Hola, Sam.', ideas: ['Food'] });

	const topic = { kind: 'lesson', id: lesson } as const;
	const id = await talkAbout(learner, topic, true);
	expect(id).not.toBe(lesson);
	// Pressed twice, it is the same one, and the greeting is still there for a lesson.
	expect(await talkAbout(learner, topic, true)).toBe(id);
	expect((await getOpening(courseId))?.greeting).toBe('Hola, Sam.');
	await jobFinished(lessonJob(id));
	expect(await listMessages(id)).toMatchObject([{ author: 'teacher' }]);
	await sendMessage(id, '[debug]', { isAloud: true });
	await jobFinished(lessonJob(id));
	const { args, prompt } = await seenIn(id);
	const system = args[args.indexOf('--system-prompt') + 1];
	expect(system).toContain('The lesson they have just finished');
	expect(system).toContain('[corrected: "son la una" to "es la una"]');
	expect(prompt).toContain('read out');
	expect(prompt).not.toContain('have said this message aloud');

	// Not what belongs to somebody else, and not what is gone.
	const other = await newLearner('Ida');
	const theirs = await talkAbout(other, topic, true);
	await jobFinished(lessonJob(theirs));
	await sendMessage(theirs, '[debug]');
	await jobFinished(lessonJob(theirs));
	expect(JSON.stringify((await seenIn(theirs)).args)).not.toContain('just finished');
	expect(readTopic(`text:${id}`)).toEqual({ kind: 'text', id });
	expect(readTopic('')).toBeNull();
	expect(readTopic(`else:${id}`)).toBeNull();
});

it('plays the part in a scene that it has been given, and speaks first', async () => {
	const learner = await newLearner();
	const open = async (topic: Topic) => {
		const id = await talkAbout(learner, topic, false);
		await jobFinished(lessonJob(id));
		expect(await listMessages(id)).toMatchObject([{ author: 'teacher' }]);
		await send(id, '[debug]');
		const { args, prompt } = await seenIn(id);
		return { lesson: await getLesson(id), system: args[args.indexOf('--system-prompt') + 1], prompt };
	};
	const { lesson, system, prompt } = await open({ kind: 'scene', id: 'bar' });
	expect(system).toContain('You are the barista');
	expect(system).toContain('At most eight words');
	expect(prompt).not.toContain('read out');
	// It is known by the name it had on the page.
	expect(titleOf(lesson)).toBe('Order at a bar');

	const chat = await open({ kind: 'chat', id: 'likes' });
	expect(chat.system).toContain('you do not know what that is');
	expect(titleOf({ ...chat.lesson, title: null })).toBe('Something you like');
	expect(titleOf(chat.lesson)).toBe('A lesson');
	expect(readTopic('scene:bar')).toEqual({ kind: 'scene', id: 'bar' });
	for (const kind of ['scene', 'chat'] as const)
		expect(await describeTopic(learner, { kind, id: 'toString' })).toBe('');
});

it('keeps the ideas with the greeting they belong to', async () => {
	const learner = await newLearner();
	await saveOpening(learner.courseId, { greeting: 'Hola, Sam.', ideas: ['Food'] });
	const greeted = await getLesson(await beginLesson(learner, null, true));
	expect(greeted.ideas).toEqual(['Food']);
	expect(await listMessages(greeted.id)).toMatchObject([{ text: 'Hola, Sam.' }]);
	const { ideas } = await getLesson(await startLesson(learner.courseId, 'Something else'));
	expect(ideas).toEqual([]);
});

it('greets with what they have been shown, and only once they have seen it', async () => {
	const learner = await newLearner('Guided');
	const unit = findUnit('first-words')!;
	const guide = (await askForGuide(learner, unit))!;
	// The greeting waits for the phrases, as it asks for one of them.
	await greet(learner);
	expect(await getOpening(learner.courseId)).toEqual({ greeting: GREETING, ideas: [], after: unit.id });
	const early = await beginLesson(learner, unit);
	await jobFinished(lessonJob(early));
	// They have not looked at them, so the teacher shows them first.
	expect((await listMessages(early)).map(({ text }) => text)).not.toContain(GREETING);
	await send(early, 'Hola [debug]');
	const systemOf = async (lesson: string) => {
		const { args } = JSON.parse((await listMessages(lesson)).at(-1)!.text);
		return String(args[args.indexOf('--system-prompt') + 1]);
	};
	expect(await systemOf(early)).toContain('This is a guided lesson');
	expect(await systemOf(early)).toContain('They have not been shown anything yet');

	await db.delete(lessons);
	await db.update(guides).set({ seen: 4, finishedAt: new Date() }).where(eq(guides.id, guide.id));
	const lesson = await beginLesson(learner, unit);
	expect((await listMessages(lesson)).map(({ text }) => text)).toEqual([GREETING]);
	await send(lesson, 'Hola [debug]');
	const system = await systemOf(lesson);
	expect(system).toContain('- ¿Cómo te llamas? = What is your name? (To a friend.)');
	expect(system).toContain('The rule: I or you.');
	expect(system).not.toContain('They have not been shown anything yet');

	// Who just talks is in no lesson.
	const chat = await talkAbout(learner, { kind: 'chat', id: 'any' }, false);
	await jobFinished(lessonJob(chat));
	await send(chat, 'Hola [debug]');
	expect(await systemOf(chat)).not.toContain('guided lesson');
	expect(await systemOf(chat)).toContain('about nothing in particular');
});
