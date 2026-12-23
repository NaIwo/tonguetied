import { eq } from 'drizzle-orm';
import { beforeAll, expect, it } from 'vitest';
import { findUnit, toLearner, UNITS } from '../path.ts';
import { listBelongings } from './belongings.ts';
import { db, migrate } from './db.ts';
import { currentLearner } from './learner.ts';
import {
	chooseUnit,
	reopenUnit,
	getPath,
	pathFor,
	recordEvidence,
	setFollowPath,
	setUnitState,
	startPathAgain,
	stateOf,
	type Evidence
} from './path.ts';
import { canDos, clips, courses, lessons, messages, rounds, texts } from './schema.ts';
import { listOpenLessons } from './teacher/teacher.ts';
import { finishText } from './reading/store.ts';
import { getDone, mainWay, nextIn, nextStep } from './ways.ts';
import { createUser, setLearningLanguage, setLevel, setNativeLanguage } from './users.ts';

const DAY = 24 * 60 * 60_000;
beforeAll(migrate);

async function newLearner(name: string) {
	const user = await createUser(name, 'good-password');
	if (!user) throw new Error('username taken');
	await setLearningLanguage(user.id, 'es');
	await setNativeLanguage(user.id, 'pl');
	await setLevel(user.id, 'es', 'A1');
	return (await currentLearner(user.id))!;
}
const wrote = (can: number): Evidence => ({ unit: 'first-words', can, how: 'produced', right: true });

it('has units with ids of their own and grammar for every language', () => {
	expect(new Set(UNITS.map(({ id }) => id)).size).toBe(UNITS.length);
	for (const { grammar, can } of UNITS) {
		expect(Object.keys(grammar).sort()).toEqual(['de', 'en', 'es', 'fr', 'it']);
		expect(can.length).toBeGreaterThan(0);
	}
});

it('goes on once everything in a unit has been shown twice', async () => {
	const learner = await newLearner('path-steps');
	const now = Date.now();
	expect((await getPath(learner)).unit?.id).toBe('first-words');
	await recordEvidence(learner.courseId, [wrote(0), wrote(1), wrote(2)], now - DAY);
	expect(await getPath(learner)).toMatchObject({ unit: { id: 'first-words' }, shown: [] });
	await recordEvidence(learner.courseId, [wrote(0)], now);
	expect((await getPath(learner)).shown).toEqual([0]);
	await recordEvidence(learner.courseId, [wrote(1), wrote(2)], now);
	const { unit, states, due } = await getPath(learner);
	expect(unit?.id).toBe('about-me');
	expect(states.get('first-words')).toBe('done');
	expect(due).toBeNull();
	expect((await getPath(learner, now + 4 * DAY)).due?.unit.id).toBe('first-words');
});

it('waits longer every time, unless it goes wrong', async () => {
	const learner = await newLearner('path-pauses');
	const start = Date.now() - 200 * DAY;
	const record = (day: number, right = true) =>
		recordEvidence(learner.courseId, [{ ...wrote(0), right }], start + day * DAY);
	const dueOn = async () => {
		const [row] = await db.select().from(canDos).where(eq(canDos.courseId, learner.courseId));
		return row?.due && Math.round((row.due.getTime() - start) / DAY);
	};
	const days: (number | null | undefined)[] = [];
	// The one on day 15 comes too early to count.
	for (const day of [0, 1, 4, 13, 15, 40]) {
		await record(day);
		days.push(await dueOn());
	}
	expect(days).toEqual([null, 4, 13, 40, 40, 121]);
	await record(121, false);
	expect(await dueOn()).toBe(122);
	await record(122);
	expect(await dueOn()).toBe(125);
});

it('takes two devices at once', async () => {
	const learner = await newLearner('path-devices');
	const say = () => setUnitState(learner.courseId, 'about-me', 'claimed');
	await Promise.all([say(), say(), say(), say()]);
	expect((await getPath(learner)).states.get('about-me')).toBe('claimed');
});

it('does not take picking for being able to say it', async () => {
	const learner = await newLearner('path-picks');
	const now = Date.now();
	for (let day = 9; day >= 0; day--)
		await recordEvidence(
			learner.courseId,
			[{ unit: 'first-words', can: 0, how: 'picked', right: true }],
			now - day * DAY
		);
	expect((await getPath(learner)).shown).toEqual([]);
	await recordEvidence(learner.courseId, [{ unit: 'first-words', can: 7, how: 'picked', right: true }]);
	await recordEvidence(learner.courseId, [{ unit: 'no-such-unit', can: 0, how: 'picked', right: true }]);
});

it('leaves the choice to the learner', async () => {
	const learner = await newLearner('path-choice');
	await chooseUnit(learner.courseId, findUnit('at-the-cafe')!);
	expect((await getPath(learner)).unit).toBe(findUnit('at-the-cafe'));
	// On from there, and what was left out comes at the end.
	await setUnitState(learner.courseId, 'at-the-cafe', 'claimed');
	expect((await getPath(learner)).unit?.id).toBe('family-and-friends');
	for (const { id, level } of UNITS)
		if (level === 'A1' && id !== 'numbers') await setUnitState(learner.courseId, id, 'skipped');
	expect(await getPath(learner)).toMatchObject({ unit: { id: 'numbers' }, next: [] });
	await setUnitState(learner.courseId, 'numbers', 'skipped');
	expect((await getPath(learner)).unit).toBeNull();
	expect((await pathFor(learner)).guidance).toBe('none');
	await chooseUnit(learner.courseId, findUnit('first-words')!);
	expect(await getPath(learner)).toMatchObject({ unit: { id: 'first-words' }, next: [] });
	// Taking back what they have marked does not move them.
	await reopenUnit(learner.courseId, findUnit('numbers')!);
	expect(await getPath(learner)).toMatchObject({ unit: { id: 'first-words' }, next: [{ id: 'numbers' }] });
	await chooseUnit(learner.courseId, findUnit('trips')!);
	expect((await getPath(learner)).unit?.id).toBe('trips');

	// Another level starts from its beginning, the same one goes on.
	await setLevel(learner.userId, 'es', 'A1');
	expect((await getPath(learner)).unit?.id).toBe('trips');
	await setLevel(learner.userId, 'es', 'A2');
	expect((await getPath({ ...learner, level: 'A2' })).unit?.id).toBe('small-talk');
});

it('has a beginner start with nothing but the path, and leaves alone who does not want it', async () => {
	const learner = await newLearner('path-guidance');
	const { guidance, text } = await pathFor(learner);
	expect(guidance).toBe('all');
	expect(text).toContain('First words (A1)\n1. Can say hello and goodbye\n');
	expect(text).toContain('[After it]\nAbout me, Numbers and details, At the café');
	await setUnitState(learner.courseId, 'first-words', 'claimed');
	expect((await pathFor(learner)).guidance).toBe('some');
	await setFollowPath(learner.userId, false);
	const after = (await currentLearner(learner.userId))!;
	expect(await pathFor(after)).toEqual({ unit: null, guidance: 'none', text: '' });
});

it('forgets what was prepared only when the unit changes', async () => {
	const { courseId, userId } = await newLearner('path-prepared');
	const prepared = {
		opening: { greeting: 'Hola', ideas: [] },
		topics: ['Food'],
		textIdeas: ['A lost key']
	};
	const prepare = () => db.update(courses).set(prepared).where(eq(courses.id, courseId));
	const left = async () => {
		const [course] = await db.select().from(courses).where(eq(courses.id, courseId));
		// They have nothing to do with the unit.
		expect(course?.textIdeas).toEqual(prepared.textIdeas);
		return [course?.opening, course?.topics].filter(Boolean).length;
	};
	await prepare();
	await setUnitState(courseId, 'my-day', 'skipped');
	await recordEvidence(courseId, [wrote(0), wrote(1), wrote(2)], Date.now() - DAY);
	expect(await left()).toBe(2);
	await recordEvidence(courseId, [wrote(0), wrote(1), wrote(2)]);
	expect(await left()).toBe(0);
	await prepare();
	await setUnitState(courseId, 'about-me', 'claimed');
	expect(await left()).toBe(0);
	await prepare();
	await setFollowPath(userId, false);
	expect(await left()).toBe(0);
	// Then it was not for a unit.
	await prepare();
	await setUnitState(courseId, 'numbers', 'claimed');
	expect(await left()).toBe(2);
});

it('knows what has been done in a unit', async () => {
	const { courseId } = await newLearner('path-work');
	const unit = 'first-words';
	const nothing = { lesson: null, practice: null, listening: null, reading: null };
	const say = (lessonId: string, createdAt = new Date()) =>
		db.insert(messages).values({ lessonId, author: 'learner', text: 'Hola', createdAt }).returning();
	await db.insert(lessons).values({ courseId });
	await db.insert(texts).values([{ courseId, unit }, { courseId, title: 'Without a unit' }]);
	await db.insert(rounds).values({ courseId, unit, mode: 'type' });
	expect(await nextIn(courseId, unit)).toEqual({ main: 'lesson', openLesson: null });

	// Begun by the teacher and not answered: there to go on with, but nothing they have done.
	const [lesson] = await db.insert(lessons).values({ courseId, unit }).returning();
	expect(await getDone(courseId, unit)).toEqual(nothing);
	expect(await nextIn(courseId, unit)).toEqual({ main: 'lesson', openLesson: lesson!.id });

	const at = new Date('2026-01-02');
	const [message] = await say(lesson!.id);
	const [clip] = await db.insert(clips).values({ courseId, unit, form: 'message' }).returning();
	await db.insert(rounds).values({ courseId, clipId: clip!.id, mode: 'type', finishedAt: at });
	const [text] = await db.insert(texts).values({ courseId, unit, title: 'El gato' }).returning();
	// Having got a text is not having read it.
	expect((await getDone(courseId, unit)).reading).toBeNull();
	await finishText(text!.id);
	const done = await getDone(courseId, unit);
	expect(done).toMatchObject({ practice: null, listening: at, reading: expect.any(Date) });
	expect(done.lesson).toEqual(expect.any(Date));
	expect((await nextIn(courseId, unit)).openLesson).toBe(lesson!.id);

	await db.update(lessons).set({ reviewedUpTo: message!.id }).where(eq(lessons.id, lesson!.id));
	expect(await nextIn(courseId, unit)).toEqual({ main: 'practice', openLesson: null });
	// One that was left will be reviewed soon, and is closed then.
	const [left] = await db.insert(lessons).values({ courseId, unit }).returning();
	await say(left!.id, new Date(Date.now() - DAY));
	expect((await nextIn(courseId, unit)).openLesson).toBeNull();
	expect((await listOpenLessons(courseId)).map(({ isAnswered }) => isAnswered)).toEqual([false]);
});

it('leads on from what is over', async () => {
	const learner = await newLearner('path-leads');
	const step = { unit: 'first-words', openLesson: null, turn: null };
	expect(await nextStep(learner)).toEqual({ ...step, way: 'lesson' });
	expect(await nextStep(learner, 'lesson')).toEqual({ ...step, way: 'practice' });
	expect(await nextStep(learner, 'practice')).toEqual({ ...step, way: 'lesson' });
	// They are still in the middle of it, but have just done something else.
	const [lesson] = await db
		.insert(lessons)
		.values({ courseId: learner.courseId, unit: 'first-words' })
		.returning();
	expect(await nextStep(learner, 'reading')).toEqual({ ...step, way: 'lesson', openLesson: lesson!.id });
	expect(await nextStep({ ...learner, followPath: false })).toBeNull();

	// What is over was for a unit that is over, too.
	expect((await nextStep(learner, 'practice', 'first-words'))?.turn).toBeNull();
	await setUnitState(learner.courseId, 'first-words', 'done');
	expect(await nextStep(learner, 'practice', 'first-words')).toMatchObject({
		unit: 'about-me',
		turn: { done: 'First words', next: 'About me' }
	});
	expect((await nextStep(learner, 'practice'))?.turn).toBeNull();
	await setUnitState(learner.courseId, 'numbers', 'skipped');
	expect((await nextStep(learner, 'practice', 'numbers'))?.turn).toEqual({ done: null, next: 'About me' });
});

it('tells what has gone well once from what is sure', async () => {
	const learner = await newLearner('path-begun');
	await recordEvidence(learner.courseId, [wrote(0), { ...wrote(1), right: false }], Date.now() - DAY);
	expect(await getPath(learner)).toMatchObject({ shown: [], begun: [0] });
	await recordEvidence(learner.courseId, [wrote(0)]);
	const { shown, begun } = await getPath(learner);
	expect([0, 1].map((can) => stateOf(can, shown, begun))).toEqual(['shown', 'open']);
});

it('leads through a unit, and then has them talk and practise in turns', () => {
	const [first, second, third, fourth] = [1, 2, 3, 4].map((day) => new Date(day * DAY));
	const none = { lesson: null, practice: null, listening: null, reading: null };
	expect(mainWay(none, true)).toBe('lesson');
	expect(mainWay({ ...none, lesson: first! }, true)).toBe('practice');
	expect(mainWay({ ...none, lesson: first!, practice: second! }, true)).toBe('listening');
	expect(mainWay({ ...none, lesson: first!, practice: second! }, false)).toBe('reading');
	const all = { lesson: first!, practice: second!, listening: null, reading: fourth! };
	expect(mainWay(all, false)).toBe('lesson');
	expect(mainWay({ ...all, listening: third! }, true)).toBe('lesson');
	expect(mainWay({ ...all, lesson: fourth! }, false)).toBe('practice');
});

it('takes understanding for enough where that is the point', async () => {
	const about = /^Can (understand|follow|notice|spot|read|recognise|separate)\b/;
	for (const { id, can, understanding = [] } of UNITS)
		expect([id, ...understanding]).toEqual([
			id,
			...can.flatMap((one, place) => (about.test(one) ? [place] : []))
		]);

	const learner = await newLearner('path-understands');
	const now = Date.now();
	for (const day of [1, 0])
		await recordEvidence(
			learner.courseId,
			[0, 1].map((can) => ({ unit: 'buying-food', can, how: 'understood', right: true })),
			now - day * DAY
		);
	expect((await getPath(learner)).progress).toEqual(new Map([['buying-food', [1]]]));
});

it('counts occasions from the last one that counted', async () => {
	const learner = await newLearner('path-occasions');
	const start = Date.now() - DAY;
	const minutes = async (minute: number, right = true) => {
		await recordEvidence(learner.courseId, [{ ...wrote(0), right }], start + minute * 60_000);
		const [row] = await db.select().from(canDos).where(eq(canDos.courseId, learner.courseId));
		return row?.occasions;
	};
	// Something wrong or too early in between does not push the next occasion away.
	expect([await minutes(0, false), await minutes(1), await minutes(15)]).toEqual([0, 1, 1]);
	expect([await minutes(18, false), await minutes(25)]).toEqual([1, 2]);
	// A lesson can be reviewed after what they did later.
	expect(await minutes(-60)).toBe(3);
	expect(await minutes(30)).toBe(3);
});

it('never forgets what was shown', async () => {
	const learner = await newLearner('path-again');
	const all = [wrote(0), wrote(1), wrote(2)];
	await recordEvidence(learner.courseId, all, Date.now() - DAY);
	await recordEvidence(learner.courseId, all);
	expect((await getPath(learner)).unit?.id).toBe('about-me');
	// Whatever is pressed, on a page that was left open too, and after a mistake.
	await chooseUnit(learner.courseId, findUnit('first-words')!);
	await reopenUnit(learner.courseId, findUnit('first-words')!);
	await setUnitState(learner.courseId, 'first-words', 'skipped');
	await recordEvidence(learner.courseId, [{ ...wrote(0), right: false }]);
	const path = await getPath(learner);
	expect(path.unit?.id).toBe('about-me');
	expect(path.states.get('first-words')).toBe('done');
	expect(path.progress.get('first-words')).toEqual([0, 1, 2]);
	expect(path.begunIn.size).toBe(0);

	// What they have shown so far of one they skipped is kept.
	await recordEvidence(learner.courseId, [{ ...wrote(1), unit: 'numbers' }], Date.now() - DAY);
	await recordEvidence(learner.courseId, [{ ...wrote(1), unit: 'numbers' }]);
	await setUnitState(learner.courseId, 'numbers', 'skipped');
	await chooseUnit(learner.courseId, findUnit('numbers')!);
	expect((await getPath(learner)).shown).toEqual([1]);
});

it('starts again, and keeps what they made', async () => {
	const learner = await newLearner('path-from-the-start');
	const { courseId } = learner;
	expect((await listBelongings(learner)).path).toEqual([]);
	const all = [wrote(0), wrote(1), wrote(2)];
	await recordEvidence(courseId, all, Date.now() - DAY);
	await recordEvidence(courseId, all);
	await setUnitState(courseId, 'about-me', 'skipped');
	const unit = 'first-words';
	const [answered, untitled, waiting] = await db
		.insert(lessons)
		.values([{ courseId, unit, title: 'At the door' }, { courseId, unit }, { courseId, unit: 'numbers' }])
		.returning();
	await db.insert(messages).values([
		{ lessonId: answered!.id, author: 'learner', text: 'Hola' },
		{ lessonId: untitled!.id, author: 'learner', text: 'Hola' },
		{ lessonId: waiting!.id, author: 'teacher', text: 'Hi!' }
	]);
	await db.insert(rounds).values([
		{ courseId, unit, mode: 'choose', finishedAt: new Date() },
		{ courseId, unit, mode: 'choose', about: 'ser', finishedAt: new Date() }
	]);
	await db.insert(texts).values({ courseId, unit, title: 'La casa', finishedAt: new Date() });
	await db.insert(clips).values({ courseId, unit, title: 'El tren' });
	await db.update(courses).set({ opening: { greeting: 'Hi', ideas: [] } }).where(eq(courses.id, courseId));
	const before = await listBelongings(learner);
	expect(before.path).toEqual(['Your place: Numbers and details', '1 finished stop', '1 skipped stop', '3 things you have shown you can do']);
	expect(before.things).toEqual(['2 lessons', '1 text', '1 recording']);

	await startPathAgain(courseId);
	const path = await getPath(learner);
	expect(path.unit?.id).toBe('first-words');
	expect([path.states.size, path.progress.size, path.begunIn.size]).toEqual([0, 0, 0]);
	// Nothing of it counts as done there, so a lesson comes first again.
	expect(await nextIn(courseId, unit)).toEqual({ main: 'lesson', openLesson: null });
	expect(await listBelongings(learner)).toEqual({ ...before, path: [] });
	const kept = await db.select().from(lessons).where(eq(lessons.courseId, courseId)).orderBy(lessons.id);
	expect(kept.map(({ title, unit }) => [title, unit])).toEqual([['At the door', null], ['First words', null]]);
	const theirRounds = await db.select().from(rounds).where(eq(rounds.courseId, courseId)).orderBy(rounds.id);
	expect(theirRounds.map(({ about, unit }) => [about, unit])).toEqual([['First words', null], ['ser', null]]);
	const [course] = await db.select().from(courses).where(eq(courses.id, courseId));
	expect(course).toMatchObject({ level: 'A1', unit: null, opening: null });
});

it('talks to the learner about what they can do', () => {
	const cans = Object.fromEntries(UNITS.map(({ id, can }) => [id, can.map(toLearner)]));
	expect(cans['about-me']?.[0]).toBe('Say your name, where you are from and what you do');
	expect(cans['last-weekend']?.[1]).toBe('Ask somebody what they did');
	expect(cans.agreeing?.[2]).toBe('Ask others what they think');
	expect(cans.hopes?.[0]).toBe('Talk about goals and what is needed for them');
	expect(cans.feelings?.[0]).toBe('Say how something makes you feel and why');
	const left = Object.values(cans).flat().filter((can) => /\b(they|them|their|themselves)\b/.test(can));
	expect(left).toHaveLength(3);
});
