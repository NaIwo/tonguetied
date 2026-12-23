import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { askOnce, inTurn, recall, remember, tidyAnswers, type Question } from './answers.ts';
import { trackUsage } from './claude.ts';
import { closeDb, db, migrate } from './db.ts';
import { currentLearner } from './learner.ts';
import { answers, courses, lessons, texts, users } from './schema.ts';
import { createUser, setLearningLanguage, setLevel, setNativeLanguage } from './users.ts';

const DAY = 24 * 60 * 60_000;
let [sam, eva] = ['', ''];
let calls = 0;

async function newCourse(username: string) {
	const user = await createUser(username, 'good-password');
	await setNativeLanguage(user!.id, 'pl');
	await setLearningLanguage(user!.id, 'es');
	await setLevel(user!.id, 'es', 'A1');
	return (await currentLearner(user!.id))!.courseId;
}
const ask = (courseId: string, more = {}, isGood = () => true) => {
	const what = { task: 'note', model: 'opus', effort: 'low', system: 'Teach.', prompt: 'Hola' } as const;
	return askOnce(courseId, { user: courseId, once: true, ...what, ...more }, isGood);
};

beforeAll(async () => {
	if (process.env.PGHOST !== 'test-db' && !process.env.PGDATABASE?.startsWith('test_'))
		throw new Error('Run the tests with compose.dev.yaml');
	await migrate();
	trackUsage(() => calls++);
});
beforeEach(async () => {
	await db.delete(users);
	await db.delete(answers);
	[sam, eva] = [await newCourse('Sam'), await newCourse('Eva')];
	calls = 0;
});
afterAll(async () => {
	trackUsage(() => {});
	await closeDb();
});

it('asks the same only once, and shows the kept answer as if it was written', async () => {
	const first = await ask(sam);
	const onText = vi.fn();
	expect(await ask(sam, { onText })).toEqual(first);
	expect(onText).toHaveBeenCalledWith(first.text);
	expect(calls).toBe(1);
});

it('asks again when anything is different: instructions, model, question or files', async () => {
	const file = (text: string) => ({ files: [{ type: 'image/png', data: Buffer.from(text) }] });
	const different = [{}, { system: 'Teach well.' }, { model: 'sonnet' }, { prompt: 'Adiós' }, file('a'), file('b')];
	for (const more of different) await ask(sam, more);
	expect(calls).toBe(different.length);
	for (const more of different) await ask(sam, more);
	expect(calls).toBe(different.length);
});

it('gives nobody the answers of another one, and drops them with the course', async () => {
	await ask(sam);
	await ask(eva);
	expect(calls).toBe(2);
	await db.delete(courses).where(eq(courses.id, sam));
	expect((await db.select().from(answers)).map(({ courseId }) => courseId)).toEqual([eva]);
	// It may be deleted while the answer is being written.
	const said = vi.spyOn(console, 'error').mockImplementation(() => {});
	expect((await ask(sam)).text).toBeTruthy();
	expect(said).toHaveBeenCalled();
	said.mockRestore();
});

it('makes one call when the same is asked at the same moment', async () => {
	const [one, other] = await Promise.all([ask(sam), ask(sam)]);
	expect(one).toEqual(other);
	expect(calls).toBe(1);
});

it('keeps no failures', async () => {
	await ask(sam, {}, () => false);
	await expect(ask(sam, { model: 'crash' })).rejects.toThrow();
	expect(await db.$count(answers)).toBe(0);
	await ask(sam);
	expect(calls).toBe(2);
});

it('keeps what was looked up on the web for a week, with its sources', async () => {
	const web = { web: true, prompt: 'Who won? [search]' };
	const first = await ask(sam, web);
	expect(first.sources.length).toBeGreaterThan(0);
	expect(await ask(sam, web)).toEqual(first);
	expect(calls).toBe(1);
	const [{ until } = { until: null }] = await db.select({ until: answers.expiresAt }).from(answers);
	expect((until!.getTime() - Date.now()) / DAY).toBeCloseTo(7, 1);
	await db.update(answers).set({ expiresAt: new Date(Date.now() - 1000) });
	await ask(sam, web);
	expect(calls).toBe(2);
	// Without a search, an answer stays.
	await ask(eva, { web: true });
	expect(await db.$count(answers, sql`${answers.expiresAt} is null`)).toBe(1);
});

it('does not keep what was looked up in vain for good either', async () => {
	const { sources } = await ask(sam, { web: true, prompt: 'Who won? [search in vain]' });
	expect(sources).toEqual([]);
	expect(await db.$count(answers, sql`${answers.expiresAt} is null`)).toBe(0);
});

it('drops an answer with the text or the lesson it has something of', async () => {
	const [text, other] = await db
		.insert(texts)
		.values([{ courseId: sam }, { courseId: sam }])
		.returning();
	const [lesson] = await db.insert(lessons).values({ courseId: sam }).returning();
	const about = (name: string) => ({ question: { about: [name], courseId: sam }, answer: name });
	const left = async () => (await db.select().from(answers)).map(({ answer }) => answer).sort();
	await remember([
		{ ...about('text'), from: { textId: text!.id } },
		{ ...about('both'), from: { textId: text!.id } },
		{ ...about('lesson'), from: { lessonId: lesson!.id } },
		about('word')
	]);
	// It is as new as the last time it was found.
	await remember([{ ...about('both'), from: { textId: other!.id } }]);
	await db.delete(texts).where(eq(texts.id, text!.id));
	expect(await left()).toEqual(['both', 'lesson', 'word']);
	await db.delete(lessons).where(eq(lessons.id, lesson!.id));
	await db.delete(texts).where(eq(texts.id, other!.id));
	expect(await left()).toEqual(['word']);
	// It was deleted while the answer was being written.
	const said = vi.spyOn(console, 'error').mockImplementation(() => {});
	await remember([{ ...about('late'), from: { textId: text!.id } }]);
	expect(said).toHaveBeenCalled();
	said.mockRestore();
	expect(await left()).toEqual(['word']);
});

it('lets others wait for any of their questions, and go on after a failure', async () => {
	const question = (name: string): Question => ({ about: [name], courseId: sam });
	const [a, b, c, d] = [question('a'), question('b'), question('c'), question('d')];
	const order: string[] = [];
	const work = (name: string, fails = false) => async () => {
		order.push(`${name} begins`);
		await new Promise((resolve) => setTimeout(resolve, 20));
		order.push(`${name} ends`);
		if (fails) throw new Error(name);
	};
	await Promise.allSettled([
		inTurn([a, b], work('first', true)),
		inTurn([b, c], work('second')),
		inTurn([d], work('other'))
	]);
	expect(order.indexOf('second begins')).toBeGreaterThan(order.indexOf('first ends'));
	expect(order.indexOf('other begins')).toBeLessThan(order.indexOf('first ends'));
});

it('drops what was used the longest time ago when there is too much', async () => {
	const names = ['a', 'b', 'c', 'd'];
	const question = (name: string): Question => ({ about: [name], courseId: sam });
	for (const name of names) await remember([{ question: question(name), answer: name.repeat(1500) }]);
	const old = { usedAt: sql`now() - interval '40 days'` };
	const left = async () =>
		(await db.select({ answer: answers.answer }).from(answers)).map(({ answer }) => String(answer)[0]);
	await db.update(answers).set(old);
	// Asking for it counts as using it.
	await recall([question('c')]);
	await vi.waitFor(async () =>
		expect(await db.$count(answers, sql`${answers.usedAt} > now() - interval '1 day'`)).toBe(1)
	);
	await tidyAnswers();
	expect((await left()).sort()).toEqual(names);
	await tidyAnswers(2000);
	expect(await left()).toEqual(['c']);
});

it('drops what has expired', async () => {
	const until = new Date(Date.now() - 1000);
	await remember([
		{ question: { about: ['x'], courseId: sam }, answer: 1 },
		{ question: { about: ['y'], courseId: sam }, answer: 2, until }
	]);
	expect(await recall([{ about: ['y'], courseId: sam }])).toEqual([undefined]);
	await tidyAnswers();
	expect((await db.select({ answer: answers.answer }).from(answers)).map(({ answer }) => answer)).toEqual([1]);
});
