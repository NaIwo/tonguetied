import { eq } from 'drizzle-orm';
import { beforeAll, expect, it } from 'vitest';
import { findUnit, toLearner, UNITS } from '../path.ts';
import { db, migrate } from './db.ts';
import { currentLearner } from './learner.ts';
import {
	chooseUnit,
	getPath,
	getWork,
	nextWays,
	pathFor,
	recordEvidence,
	setFollowPath,
	setUnitState,
	type Evidence
} from './path.ts';
import { canDos, clips, courses, lessons, messages, rounds, texts } from './schema.ts';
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
	await chooseUnit(learner.courseId, 'at-the-cafe');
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
	await chooseUnit(learner.courseId, 'first-words');
	expect(await getPath(learner)).toMatchObject({ unit: { id: 'first-words' }, next: [] });
	await chooseUnit(learner.courseId, 'trips');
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
		return [course?.opening, course?.topics, course?.textIdeas].filter(Boolean).length;
	};
	await prepare();
	await setUnitState(courseId, 'my-day', 'skipped');
	await recordEvidence(courseId, [wrote(0), wrote(1), wrote(2)], Date.now() - DAY);
	expect(await left()).toBe(3);
	await recordEvidence(courseId, [wrote(0), wrote(1), wrote(2)]);
	expect(await left()).toBe(0);
	await prepare();
	await setUnitState(courseId, 'about-me', 'claimed');
	expect(await left()).toBe(0);
	await prepare();
	await setFollowPath(userId, false);
	expect(await left()).toBe(0);
});

it('knows what has been done in a unit', async () => {
	const { courseId } = await newLearner('path-work');
	const unit = 'first-words';
	const nothing = { lesson: null, practice: null, listening: null, reading: null };
	await db.insert(lessons).values({ courseId });
	await db.insert(texts).values([{ courseId, unit }, { courseId, title: 'Without a unit' }]);
	await db.insert(rounds).values({ courseId, unit, mode: 'type' });
	expect(await getWork(courseId, unit)).toEqual({ done: nothing, openLesson: null });

	const at = new Date('2026-01-02');
	const [lesson] = await db.insert(lessons).values({ courseId, unit }).returning();
	const [message] = await db
		.insert(messages)
		.values({ lessonId: lesson!.id, author: 'learner', text: 'Hola' })
		.returning();
	const [clip] = await db.insert(clips).values({ courseId, unit, form: 'message' }).returning();
	await db.insert(rounds).values({ courseId, clipId: clip!.id, mode: 'type', finishedAt: at });
	await db.insert(texts).values({ courseId, unit, title: 'El gato' });
	const { done, openLesson } = await getWork(courseId, unit);
	expect(done).toMatchObject({ practice: null, listening: at, reading: expect.any(Date) });
	expect(openLesson).toBe(lesson!.id);
	await db.update(lessons).set({ reviewedUpTo: message!.id }).where(eq(lessons.id, lesson!.id));
	expect((await getWork(courseId, unit)).openLesson).toBeNull();
});

it('leads through a unit, and then has them talk and practise in turns', () => {
	const [first, second, third, fourth] = [1, 2, 3, 4].map((day) => new Date(day * DAY));
	const none = { lesson: null, practice: null, listening: null, reading: null };
	expect(nextWays(none)).toEqual(['lesson', 'practice', 'listening', 'reading']);
	expect(nextWays({ ...none, lesson: first! })[0]).toBe('practice');
	expect(nextWays({ ...none, lesson: first!, practice: second! })[0]).toBe('listening');
	expect(nextWays({ ...none, practice: first!, reading: second! })[0]).toBe('lesson');
	const all = { lesson: first!, practice: second!, listening: third!, reading: fourth! };
	expect(nextWays(all)).toEqual(['lesson', 'practice', 'listening', 'reading']);
	expect(nextWays({ ...all, lesson: new Date() })).toEqual(['practice', 'listening', 'reading', 'lesson']);
	expect(nextWays({ ...all, listening: new Date(0), lesson: fourth! })[0]).toBe('practice');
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
