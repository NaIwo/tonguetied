import { readFile } from 'node:fs/promises';
import { and, eq, sql } from 'drizzle-orm';
import { beforeAll, expect, it } from 'vitest';
import { findUnit, UNITS, unitsOf } from '../path.ts';
import { listBelongings } from './belongings.ts';
import { db, migrate } from './db.ts';
import { currentLearner } from './learner.ts';
import {
	chooseUnit,
	describeUnit,
	reopenUnits,
	getPath,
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
	expect(await nextIn(courseId, unit)).toMatchObject({ main: 'lesson', openLesson: null });

	// Begun by the teacher and not answered: there to go on with, but nothing they have done.
	const [lesson] = await db.insert(lessons).values({ courseId, unit }).returning();
	expect(await getDone(courseId, unit)).toEqual(nothing);
	expect(await nextIn(courseId, unit)).toMatchObject({ main: 'lesson', openLesson: lesson!.id });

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
	const steps = (isTalked: boolean) => [
		{ way: 'lesson', isDone: isTalked },
		{ way: 'practice', isDone: false },
		{ way: 'listening', isDone: true },
		{ way: 'reading', isDone: true }
	];
	expect(await nextIn(courseId, unit)).toMatchObject({ openLesson: lesson!.id, steps: steps(false) });

	await db.update(lessons).set({ reviewedUpTo: message!.id }).where(eq(lessons.id, lesson!.id));
	expect(await nextIn(courseId, unit)).toEqual({ main: 'practice', openLesson: null, steps: steps(true) });
	// The same for many at once, whatever there is in them.
	const all = await listSteps(courseId, ['about-me', unit]);
	expect(all.get(unit)).toEqual({ openLesson: null, steps: steps(true) });
	expect(all.get('about-me')?.steps.every(({ isDone }) => !isDone)).toBe(true);
	// One that was left will be reviewed soon, and is closed then.
	const [left] = await db.insert(lessons).values({ courseId, unit }).returning();
	await say(left!.id, new Date(Date.now() - DAY));
	expect((await nextIn(courseId, unit)).openLesson).toBeNull();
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
	const step = { unit: 'first-words', openLesson: null, turn: null };
	expect(await nextStep(learner)).toMatchObject({ ...step, way: 'lesson' });
	expect(await nextStep(learner, 'lesson')).toMatchObject({ ...step, way: 'practice' });
	expect(await nextStep(learner, 'practice')).toMatchObject({ ...step, way: 'lesson' });
	// They are still in the middle of it, but have just done something else.
	const [lesson] = await db
		.insert(lessons)
		.values({ courseId: learner.courseId, unit: 'first-words' })
		.returning();
	expect(await nextStep(learner, 'reading')).toMatchObject({ ...step, way: 'lesson', openLesson: lesson!.id });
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
	// Nothing of it counts as done there, so a lesson comes first again.
	expect(await nextIn(courseId, unit)).toMatchObject({ main: 'lesson', openLesson: null });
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
	const before = async (name: string, over: [string, UnitState][], chosen: string | null = null, level = 'A1' as const) => {
		const { courseId } = await newLearner(`grown-${name}`);
		if (over.length)
			await db.insert(unitStates).values(over.map(([unit, state]) => ({ courseId, unit, state })));
		await db.update(courses).set({ unit: chosen }).where(eq(courses.id, courseId));
		return { courseId, level };
	};
	const upTo = (last: string) => {
		// What A1 was then.
		const old = 'first-words about-me numbers at-the-cafe family-and-friends my-things likes days-and-times my-day buying-food around-town getting-around my-home clothes making-plans last-weekend'.split(' ');
		return old.slice(0, old.indexOf(last) + 1).map((unit): [string, UnitState] => [unit, 'done']);
	};
	const learners = [
		await before('begun', []),
		await before('middle', upTo('my-day')),
		// They had gone on from somewhere, finished that, and were at what came after it.
		await before('ahead', [['clothes', 'done'], ['first-words', 'claimed']], 'clothes'),
		// All after it was over, so what they had left out was next.
		await before('round', upTo('last-weekend').filter(([unit]) => unit !== 'numbers'), 'my-day'),
		await before('elsewhere', upTo('about-me'), 'trips'),
		await before('finished', upTo('last-weekend'))
	];
	await db.execute(sql.raw(migration));
	const now = await Promise.all(learners.map((learner) => getPath(learner)));
	expect(now.map(({ unit }) => unit?.id)).toEqual(['first-words', 'buying-food', 'making-plans', 'numbers', 'trips', undefined]);
	// Nothing they have done is lost, and the end of the level is still the end.
	expect(now[1]!.states.size).toBe(9);
	const { courseId } = learners.at(-1)!;
	const skipped = and(eq(unitStates.courseId, courseId), eq(unitStates.state, 'skipped'));
	expect(await db.$count(unitStates, skipped)).toBe(unitsOf('A1').length - 16);
	expect(now.at(-1)!.states.get('my-day')).toBe('done');
});
