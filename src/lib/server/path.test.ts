import { readFile } from 'node:fs/promises';
import { eq, sql } from 'drizzle-orm';
import { beforeAll, expect, it } from 'vitest';
import type { Level } from '../levels.ts';
import { findUnit, UNITS, unitsOf } from '../path.ts';
import { listBelongings } from './belongings.ts';
import { db, migrate } from './db.ts';
import { currentLearner } from './learner.ts';
import {
	chooseUnit,
	describeUnit,
	reopenUnits,
	getPath,
	knownSoFar,
	pathFor,
	recordEvidence,
	setFollowPath,
	setUnitState,
	startPathAgain,
	stateOf,
	type Evidence,
	type UnitState
} from './path.ts';
import { asides, canDos, clips, courses, lessons, messages, rounds, texts, unitStates } from './schema.ts';
import { listOpenLessons } from './teacher/teacher.ts';
import { finishText } from './reading/store.ts';
import { getDone, listSteps, mainWay, nextIn, nextStep } from './ways.ts';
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

it('knows what somebody has had, and only at the beginning', async () => {
	const learner = await newLearner('path-known');
	const idsOf = async (id?: string) =>
		(await knownSoFar(learner, id ? findUnit(id)! : null))?.units.map((one) => one.id);
	expect(await idsOf()).toEqual(['first-words']);
	// A text about a later topic may have the words of that one too.
	expect(await idsOf('at-the-cafe')).toEqual(['first-words', 'at-the-cafe']);
	await setUnitState(learner.courseId, 'first-words', 'done');
	expect(await idsOf()).toEqual(['first-words', 'about-me']);
	// Whoever has left something out has not learned it here.
	await setUnitState(learner.courseId, 'about-me', 'skipped');
	expect(await idsOf()).toEqual(['first-words', 'how-it-sounds']);
	expect(await knownSoFar({ ...learner, level: 'A2' })).toBeNull();
	expect(await knownSoFar({ ...learner, followPath: false })).toBeNull();
});

it('counts a unit as done once all of it is shown, though they had left it out', async () => {
	const { courseId, ...learner } = await newLearner('path-after-all');
	await setUnitState(courseId, 'first-words', 'skipped');
	for (const at of [Date.now() - DAY, Date.now()]) {
		expect((await getPath({ courseId, ...learner })).states.get('first-words')).toBe('skipped');
		await recordEvidence(courseId, [wrote(0), wrote(1), wrote(2)], at);
	}
	expect((await getPath({ courseId, ...learner })).states.get('first-words')).toBe('done');
});

it('says what has to be heard, and does not ask others to come back to it', async () => {
	const learner = await newLearner('path-aloud');
	const unit = findUnit('how-it-sounds')!;
	expect(describeUnit(unit, 'es', [0])).toMatch(/^1\. .* \(aloud\) \(they can already\)\n2\. [^(]*$/m);
	const now = Date.now();
	for (const at of [now - DAY, now])
		await recordEvidence(
			learner.courseId,
			[0, 1].map((can) => ({ unit: unit.id, can, how: 'produced', right: true })),
			at
		);
	expect((await getPath(learner, now + 9 * DAY)).due).toEqual({ unit, can: 1 });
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
	expect((await getPath(learner)).unit?.id).toBe('a-first-conversation');
	for (const { id, level } of UNITS)
		if (level === 'A1' && id !== 'numbers') await setUnitState(learner.courseId, id, 'skipped');
	expect(await getPath(learner)).toMatchObject({ unit: { id: 'numbers' }, next: [] });
	await setUnitState(learner.courseId, 'numbers', 'skipped');
	expect((await getPath(learner)).unit).toBeNull();
	expect((await pathFor(learner)).guidance).toBe('none');
	await chooseUnit(learner.courseId, findUnit('first-words')!);
	expect(await getPath(learner)).toMatchObject({ unit: { id: 'first-words' }, next: [] });
	// Taking back what they have marked does not move them.
	await reopenUnits(learner.courseId, [findUnit('numbers')!]);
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
	expect(text).toContain('[After it]\nAbout me, How it sounds, Numbers and details');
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
		textIdeas: { story: [{ title: 'A lost key', drawing: 'key' as const }] }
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
	const nothing = { learn: null, lesson: null, practice: null, listening: null, reading: null };
	const say = (lessonId: string, createdAt = new Date()) =>
		db.insert(messages).values({ lessonId, author: 'learner', text: 'Hola', createdAt }).returning();
	const lessonIn = async () => (await nextIn(courseId, unit)).steps.find(({ way }) => way === 'lesson')?.href;
	await db.insert(lessons).values({ courseId });
	await db.insert(texts).values([{ courseId, unit }, { courseId, title: 'Without a unit' }]);
	await db.insert(rounds).values({ courseId, unit, mode: 'type' });
	expect(await nextIn(courseId, unit)).toMatchObject({ main: 'learn', after: ['lesson', 'practice'] });
	expect(await lessonIn()).toBeNull();

	// Begun by the teacher and not answered: there to go on with, but nothing they have done, and they
	// still do not know what to answer.
	const [lesson] = await db.insert(lessons).values({ courseId, unit }).returning();
	expect(await getDone(courseId, unit)).toEqual(nothing);
	expect(await nextIn(courseId, unit)).toMatchObject({ main: 'learn', after: ['lesson', 'practice'] });
	expect(await lessonIn()).toBe(`/lessons/${lesson!.id}`);

	const at = new Date('2026-01-02');
	const [message] = await say(lesson!.id);
	expect(await nextIn(courseId, unit)).toMatchObject({ main: 'lesson', after: ['practice', 'listening'] });
	const [clip] = await db.insert(clips).values({ courseId, unit, form: 'message' }).returning();
	await db.insert(rounds).values({ courseId, clipId: clip!.id, mode: 'type', finishedAt: at });
	const [text] = await db.insert(texts).values({ courseId, unit, title: 'El gato' }).returning();
	// Having got a text is not having read it.
	expect((await getDone(courseId, unit)).reading).toBeNull();
	await finishText(text!.id);
	const done = await getDone(courseId, unit);
	expect(done).toMatchObject({ practice: null, listening: at, reading: expect.any(Date) });
	// A hello alone is no lesson, until they end it or have said more.
	expect(done.lesson).toBeNull();
	const [talk] = await db.insert(lessons).values({ courseId, unit: 'about-me' }).returning();
	for (let index = 0; index < 5; index++) await say(talk!.id);
	expect((await getDone(courseId, 'about-me')).lesson).toBeNull();
	await say(talk!.id);
	expect((await getDone(courseId, 'about-me')).lesson).toEqual(expect.any(Date));
	await db.delete(lessons).where(eq(lessons.id, talk!.id));
	const steps = (isTalked: boolean) => [
		// They have gone on without it, so it is only there for them.
		{ way: 'learn', isDone: false, isLeftOut: true, href: null },
		{ way: 'lesson', isDone: isTalked, isLeftOut: false, href: isTalked ? null : `/lessons/${lesson!.id}` },
		{ way: 'practice', isDone: false, isLeftOut: false, href: null },
		{ way: 'listening', isDone: true, isLeftOut: false, href: null },
		{ way: 'reading', isDone: true, isLeftOut: false, href: null }
	];
	expect(await nextIn(courseId, unit)).toMatchObject({ main: 'lesson', steps: steps(false) });

	await db.update(lessons).set({ reviewedUpTo: message!.id }).where(eq(lessons.id, lesson!.id));
	expect(await nextIn(courseId, unit)).toEqual({
		main: 'practice',
		after: ['lesson', 'practice'],
		steps: steps(true)
	});
	// The same for many at once, whatever there is in them.
	const all = await listSteps(courseId, ['about-me', unit]);
	expect(all.get(unit)).toEqual({ steps: steps(true) });
	expect(all.get('about-me')?.steps.every(({ isDone }) => !isDone)).toBe(true);
	// One that was left will be reviewed soon, and is closed then.
	const [left] = await db.insert(lessons).values({ courseId, unit }).returning();
	await say(left!.id, new Date(Date.now() - DAY));
	expect(await lessonIn()).toBeNull();
	expect((await listOpenLessons(courseId)).map(({ isAnswered }) => isAnswered)).toEqual([false]);
});

it('offers listening until somebody reads on without it', async () => {
	const { courseId } = await newLearner('path-listens');
	const unit = 'about-me';
	const [lesson] = await db.insert(lessons).values({ courseId, unit }).returning();
	const [message] = await db.insert(messages).values({ lessonId: lesson!.id, author: 'learner', text: 'Hola' }).returning();
	await db.update(lessons).set({ reviewedUpTo: message!.id }).where(eq(lessons.id, lesson!.id));
	await db.insert(rounds).values({ courseId, unit, mode: 'type', finishedAt: new Date() });
	expect((await nextIn(courseId, unit)).main).toBe('listening');
	const [text] = await db.insert(texts).values({ courseId, unit: 'first-words', title: 'El gato' }).returning();
	await finishText(text!.id);
	expect((await nextIn(courseId, unit)).main).toBe('reading');
});

it('leads on from what is over', async () => {
	const learner = await newLearner('path-leads');
	const step = { unit: 'first-words', href: null, turn: null };
	expect(await nextStep(learner, 'learn', 'first-words')).toMatchObject({ ...step, way: 'lesson' });
	expect(await nextStep(learner, 'lesson', 'first-words')).toMatchObject({ ...step, way: 'practice' });
	expect(await nextStep(learner, 'practice', 'first-words')).toMatchObject({ ...step, way: 'lesson' });
	// After something that was for no unit, they have to be told which one this is.
	const turn = { done: null, next: 'First words' };
	expect(await nextStep(learner)).toMatchObject({ ...step, turn, way: 'learn' });
	// They are still in the middle of it, but have just done something else.
	const [lesson] = await db
		.insert(lessons)
		.values({ courseId: learner.courseId, unit: 'first-words' })
		.returning();
	expect(await nextStep(learner, 'reading', 'first-words')).toMatchObject({ ...step, way: 'lesson', href: `/lessons/${lesson!.id}` });
	expect(await nextStep({ ...learner, followPath: false })).toBeNull();

	// What is over was for a unit that is over, too.
	expect((await nextStep(learner, 'practice', 'first-words'))?.turn).toBeNull();
	await setUnitState(learner.courseId, 'first-words', 'done');
	expect(await nextStep(learner, 'practice', 'first-words')).toMatchObject({
		unit: 'about-me',
		turn: { done: 'First words', next: 'About me' }
	});
	// The next one begins with what there is to learn, whatever the last one ended with.
	expect((await nextStep(learner, 'lesson', 'first-words'))?.way).toBe('learn');
	expect((await nextStep(learner, 'lesson', 'about-me'))?.way).toBe('practice');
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
	const nothing = { learn: null, lesson: null, practice: null, listening: null, reading: null };
	expect(mainWay(nothing, true)).toBe('learn');
	const none = { ...nothing, learn: first! };
	expect(mainWay(none, true)).toBe('lesson');
	expect(mainWay({ ...none, lesson: first! }, true)).toBe('practice');
	expect(mainWay({ ...none, lesson: first!, practice: second! }, true)).toBe('listening');
	expect(mainWay({ ...none, lesson: first!, practice: second! }, false)).toBe('reading');
	const all = { learn: first!, lesson: first!, practice: second!, listening: null, reading: fourth! };
	// It is the only step that is open, so nobody is sent back to one that is not.
	expect(mainWay(all, false)).toBe('listening');
	expect(mainWay({ ...all, listening: third! }, true)).toBe('lesson');
	expect(mainWay({ ...all, listening: third!, lesson: fourth! }, false)).toBe('practice');
});

it('takes understanding for enough where that is the point', async () => {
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
	await reopenUnits(learner.courseId, [findUnit('first-words')!]);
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
	// They have shown nothing yet, but the topic shows them that they have practised.
	const { courseId: id, level } = await newLearner('path-first-step');
	await db.insert(rounds).values({ courseId: id, unit: 'first-words', mode: 'choose', finishedAt: new Date() });
	expect((await listBelongings({ courseId: id, level })).path).toEqual(['1 finished step']);
	await startPathAgain(id);
	expect((await listBelongings({ courseId: id, level })).path).toEqual([]);

	const all = [wrote(0), wrote(1), wrote(2)];
	await recordEvidence(courseId, all, Date.now() - DAY);
	await recordEvidence(courseId, all);
	await setUnitState(courseId, 'about-me', 'skipped');
	const unit = 'first-words';
	const [answered, untitled, waiting, asked] = await db
		.insert(lessons)
		.values([{ courseId, unit, title: 'At the door' }, { courseId, unit }, { courseId, unit: 'numbers' }, { courseId, unit, title: 'Hello' }])
		.returning();
	await db.insert(messages).values([
		{ lessonId: answered!.id, author: 'learner', text: 'Hola' },
		{ lessonId: untitled!.id, author: 'learner', text: 'Hola' },
		{ lessonId: waiting!.id, author: 'teacher', text: 'Hi!' }
	]);
	// They have not answered yet, but asked something on the side, and that is theirs.
	const [greeting] = await db
		.insert(messages)
		.values({ lessonId: asked!.id, author: 'teacher', text: 'Hi!' })
		.returning();
	await db.insert(asides).values({ lessonId: asked!.id, messageId: greeting!.id, question: 'Why?', answer: 'So.' });
	await db.insert(rounds).values([
		{ courseId, unit, mode: 'choose', finishedAt: new Date() },
		{ courseId, unit, mode: 'choose', about: 'ser', finishedAt: new Date() }
	]);
	await db.insert(texts).values({ courseId, unit, title: 'La casa', finishedAt: new Date() });
	await db.insert(clips).values({ courseId, unit, title: 'El tren' });
	await db.update(courses).set({ opening: { greeting: 'Hi', ideas: [] } }).where(eq(courses.id, courseId));
	const before = await listBelongings(learner);
	expect(before.path).toEqual(['Your place: How it sounds', '1 finished topic', '1 topic left out', '3 things you have shown you can do']);
	expect(before.things).toEqual(['3 lessons', '1 text', '1 recording']);

	await startPathAgain(courseId);
	const path = await getPath(learner);
	expect(path.unit?.id).toBe('first-words');
	expect([path.states.size, path.progress.size, path.begunIn.size]).toEqual([0, 0, 0]);
	// Nothing of it counts as done there, so its phrases come first again.
	const next = await nextIn(courseId, unit);
	expect(next.main).toBe('learn');
	expect(next.steps.map(({ isDone, href }) => [isDone, href])).toEqual(next.steps.map(() => [false, null]));
	expect(await listBelongings(learner)).toEqual({ ...before, path: [] });
	const kept = await db.select().from(lessons).where(eq(lessons.courseId, courseId)).orderBy(lessons.id);
	expect(kept.map(({ title, unit }) => [title, unit])).toEqual([['At the door', null], ['First words', null], ['Hello', null]]);
	const theirRounds = await db.select().from(rounds).where(eq(rounds.courseId, courseId)).orderBy(rounds.id);
	expect(theirRounds.map(({ about, unit }) => [about, unit])).toEqual([['First words', null], ['ser', null]]);
	const [course] = await db.select().from(courses).where(eq(courses.id, courseId));
	expect(course).toMatchObject({ level: 'A1', unit: null, opening: null });
});

it('closes a whole chapter at once, and opens again what was only marked', async () => {
	const learner = await newLearner('path-chapter');
	const units = unitsOf('A1').slice(0, 6);
	for (const now of [Date.now() - DAY, Date.now()])
		await recordEvidence(learner.courseId, [wrote(0), wrote(1), wrote(2)], now);
	await setUnitState(learner.courseId, units.map(({ id }) => id), 'claimed');
	const path = await getPath(learner);
	expect(path.unit?.id).toBe('family-and-friends');
	expect(units.map(({ id }) => path.states.get(id))).toEqual(['done', ...Array(5).fill('claimed')]);
	await reopenUnits(learner.courseId, units);
	const after = await getPath(learner);
	expect([...after.states]).toEqual([['first-words', 'done']]);
	expect(after.unit?.id).toBe('about-me');
});

it('tells Claude what a unit brings, and that a review brings nothing new', () => {
	const unit = describeUnit(findUnit('how-it-sounds')!, 'pl', [0]);
	expect(unit).toMatch(/^How it sounds \(A1\)\n1\. Can .* \(they can already\)\n2\. Can /);
	expect(unit).toMatch(/\nWords it brings in: .+\nGrammar it brings in: .+\nSounds it is about: .*sz/);
	const review = describeUnit(findUnit('a-first-conversation')!, 'es');
	expect(review).toMatch(/nothing new.*\n- First words: .*usted.*\n- About me: soy, eres/);
	expect(review).not.toContain('Words it brings in');
	expect(describeUnit(findUnit('first-words')!, 'xx')).toContain('Grammar it brings in: what the situation needs');
});

it('has left everybody where they were when it grew', async () => {
	const migration = await readFile('drizzle/0033_longer_path.sql', 'utf8');
	// What A1 was then.
	const A1 = 'first-words about-me numbers at-the-cafe family-and-friends my-things likes days-and-times my-day buying-food around-town getting-around my-home clothes making-plans last-weekend'.split(' ');
	const upTo = (last: string) =>
		A1.slice(0, A1.indexOf(last) + 1).map((unit): [string, UnitState] => [unit, 'done']);
	type Before = { over?: [string, UnitState][]; chosen?: string; level?: Level };
	const before = async (name: string, { over = [], chosen, level = 'A1' }: Before) => {
		const learner = await newLearner(`grown-${name}`);
		const { courseId, userId } = learner;
		if (over.length)
			await db.insert(unitStates).values(over.map(([unit, state]) => ({ courseId, unit, state })));
		await db.update(courses).set({ level, unit: chosen ?? null }).where(eq(courses.id, courseId));
		return { userId, courseId, level };
	};
	const people = {
		begun: await before('begun', {}),
		middle: await before('middle', { over: upTo('my-day') }),
		// They had gone on from somewhere, finished that, and were at what came after it.
		ahead: await before('ahead', { over: [['clothes', 'done'], ['first-words', 'claimed']], chosen: 'clothes' }),
		// All after it was over, so what they had left out was next.
		round: await before('round', { over: upTo('last-weekend').filter(([unit]) => unit !== 'numbers'), chosen: 'my-day' }),
		// The same after they had changed the level and come back.
		hole: await before('hole', { over: upTo('my-day').filter(([unit]) => unit !== 'numbers') }),
		elsewhere: await before('elsewhere', { over: upTo('about-me'), chosen: 'trips' }),
		last: await before('last', { over: upTo('making-plans') }),
		finished: await before('finished', { over: upTo('last-weekend') }),
		above: await before('above', { over: [...upTo('last-weekend'), ['small-talk', 'done'], ['trips', 'done']], level: 'A2' }),
		// From the middle of one level to the next.
		between: await before('between', { over: upTo('my-day'), level: 'A2' })
	};
	type Name = keyof typeof people;
	const names = Object.keys(people) as Name[];
	const each = async (find: (name: Name) => Promise<string | undefined>) =>
		Object.fromEntries(await Promise.all(names.map(async (name) => [name, await find(name)] as const)));
	const placeOf = async (name: Name, level = people[name].level) =>
		(await getPath({ ...people[name], level })).unit?.id;
	await db.execute(sql.raw(migration));

	expect(await each((name) => placeOf(name))).toEqual({
		...{ begun: 'first-words', middle: 'buying-food', ahead: 'making-plans', round: 'numbers', hole: 'numbers' },
		...{ elsewhere: 'trips', last: 'last-weekend', finished: undefined, above: 'people', between: 'small-talk' }
	});
	// What is new before them is left out, and nothing they have done is lost.
	const { states } = await getPath(people.middle);
	expect([...states.values()].filter((state) => state === 'done')).toHaveLength(9);
	const left = [...states].flatMap(([unit, state]) => (state === 'skipped' ? [unit] : []));
	const units = unitsOf('A1').map(({ id }) => id);
	const behind = units.slice(0, units.indexOf('buying-food'));
	expect(left.sort()).toEqual(behind.filter((id) => !A1.includes(id)).sort());
	expect((await getPath(people.finished)).states.size).toBe(units.length);
	expect((await getPath(people.begun)).states.size).toBe(0);

	// Another level, and back: where that has always led, and never to something new behind them.
	const there = await each(async (name) => {
		const { userId, level } = people[name];
		const other = level === 'A1' ? 'A2' : 'A1';
		await setLevel(userId, 'es', other);
		return placeOf(name, other);
	});
	expect(there).toMatchObject({ middle: 'small-talk', finished: 'small-talk', above: undefined, between: 'buying-food' });
	expect(
		await each(async (name) => {
			await setLevel(people[name].userId, 'es', people[name].level);
			return placeOf(name);
		})
	).toEqual({
		...{ begun: 'first-words', middle: 'buying-food', ahead: 'about-me', round: 'numbers', hole: 'numbers' },
		...{ elsewhere: 'numbers', last: 'last-weekend', finished: undefined, above: 'people', between: 'small-talk' }
	});

	// After that comes what is new past everything they have done.
	for (const name of ['round', 'hole', 'last'] as const) {
		const at = await placeOf(name);
		await setUnitState(people[name].courseId, at!, 'claimed');
	}
	expect([await placeOf('round'), await placeOf('hole'), await placeOf('last')]).toEqual([
		...['a-weekend-together', 'right-now', 'a-weekend-together']
	]);
});
