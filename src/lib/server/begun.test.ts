import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { describeState } from '../begun.ts';
import type { Exercise } from '../exercises/types.ts';
import { listBegun, listNews } from './begun.ts';
import { clockIn } from './day.ts';
import { closeDb, db, migrate } from './db.ts';
import { jobFinished } from './jobs.ts';
import { currentLearner, type Learner } from './learner.ts';
import { askForClip, clipJob } from './listening/writer.ts';
import { addExercises, answerExercise, createRound, findRound, roundJob } from './practice/rounds.ts';
import { addText, fillText, setPosition } from './reading/store.ts';
import { startWriting, textJob } from './reading/writer.ts';
import { lessons, messages, rounds, texts, users, works } from './schema.ts';
import { createUser, setLearningLanguage, setLevel, setNativeLanguage } from './users.ts';
import { CUT_OFF, startWork, timeFor, watchWork } from './works.ts';

const DAY = 24 * 60 * 60_000;
const gap: Exercise = {
	kind: 'gap',
	target: { name: 'ser' },
	why: 'Because it is.',
	before: 'Yo ',
	after: ' de Polonia.',
	meaning: 'I am from Poland.',
	cue: '(ser)',
	options: ['es', 'soy', 'eres'],
	accepted: ['soy']
};

let sam: Learner;
beforeAll(migrate);
beforeEach(async () => {
	await db.delete(users);
	const user = await createUser('Sam', 'good-password');
	await setLearningLanguage(user!.id, 'es');
	await setNativeLanguage(user!.id, 'pl');
	await setLevel(user!.id, 'es', 'A1');
	sam = (await currentLearner(user!.id))!;
});
afterAll(closeDb);

const clock = (now = new Date()) => clockIn('UTC', now);
const news = async () => (await listNews(sam, clock())).map(({ title, state }) => [title, state.is]);
const shown = async (now?: Date) =>
	(await listBegun(sam, clock(now))).map(({ way, title, state, when }) => ({ way, title, when, ...state }));

async function round(answers: string[], length = 3) {
	const id = await createRound(sam.courseId, { about: 'the past', mode: 'choose', length });
	await addExercises(id, Array<Exercise>(3).fill(gap));
	const made = (await findRound(sam.courseId, id))!;
	for (const [index, answer] of answers.entries()) await answerExercise(made, index + 1, answer);
	return id;
}

describe('what somebody has begun', () => {
	it('says of a round how far it is, without what comes back', async () => {
		await round([]);
		await round(['soy']);
		await round(['soy', 'es', 'soy']);
		const last = await round(['soy', 'es', 'soy']);
		await answerExercise((await findRound(sam.courseId, last))!, 4, 'soy');
		const states = (await shown()).map(({ way: _, title: __, when: ___, ...state }) => state);
		expect(states).toEqual([
			{ is: 'done', right: 2, of: 3 },
			{ is: 'begun', done: 3, of: 3, left: 1 },
			{ is: 'begun', done: 1, of: 3, left: 2 },
			{ is: 'ready' }
		]);
	});

	it('has everything in it, whatever place it belongs to', async () => {
		await round(['soy']);
		const text = await addText(sam.courseId, { about: 'cats', length: 'short' });
		await fillText(text, sam, { title: 'El gato', body: 'Un gato.' });
		const [talk] = await db.insert(lessons).values({ courseId: sam.courseId, title: 'Kot' }).returning();
		await db.insert(messages).values({ lessonId: talk!.id, author: 'learner', text: 'Hola' });
		// Nobody has said anything in it.
		await db.insert(lessons).values({ courseId: sam.courseId, title: 'Pies' });
		const clip = await askForClip(sam, { about: 'a table', form: null, unit: null, kind: null });
		await jobFinished(clipJob(clip));
		expect((await shown()).map(({ way, title, is }) => [way, title, is]).sort()).toEqual([
			['lesson', 'Kot', 'begun'],
			['listening', 'Una mesa', 'ready'],
			['practice', 'the past', 'begun'],
			['reading', 'El gato', 'ready']
		]);
		await setPosition(text, 1);
		expect((await listBegun(sam, clock(), 'reading'))[0]).toMatchObject({
			...{ href: `/reading/${text}`, lang: 'es', what: 'A text' },
			state: { is: 'begun', done: 1, of: 1 }
		});
		const [message] = await db.select().from(messages);
		await db.update(lessons).set({ reviewedUpTo: message!.id }).where(eq(lessons.id, talk!.id));
		expect((await listBegun(sam, clock(), 'lesson')).map(({ state }) => state.is)).toEqual(['done']);
	});

	it('counts the minutes of a talk, without the hours nobody was there', async () => {
		const { courseId } = sam;
		const [talk] = await db.insert(lessons).values({ courseId, title: 'Kot' }).returning();
		for (const [author, minute] of [['teacher', 0], ['learner', 1], ['teacher', 2], ['learner', 600]] as const)
			await db.insert(messages).values({
				...{ lessonId: talk!.id, author, text: 'Hola' },
				createdAt: new Date(Date.UTC(2026, 0, 1, 0, minute))
			});
		expect((await listBegun(sam, clock(), 'lesson'))[0]?.state).toEqual({ is: 'begun', minutes: 5 });
	});

	it('says of a text what it is, and how long what is left of it takes', async () => {
		const about = async () => {
			const [text] = await listBegun(sam, clock(), 'reading');
			return [text?.drawing, describeState(text!)];
		};
		const wish = { about: 'cats', length: 'short', kind: 'letter' } as const;
		const id = await addText(sam.courseId, wish);
		const page = 'Un gato duerme. '.repeat(90).trim();
		await fillText(id, sam, { title: 'El gato', body: `${page}\n\n${page}` });
		const pages = (await listBegun(sam, clock(), 'reading')).length;
		expect(pages).toBe(1);
		const [drawing, ready] = await about();
		expect(drawing).toBe('letter');
		expect(ready).toMatch(/^Ready · Letter · \d min$/);
		await setPosition(id, 2);
		expect((await about())[1]).toMatch(/^Page 2 of \d · Letter · \d min left$/);
		const minutes = ([, state = '']: (string | undefined)[]) => Number(/(\d+) min/.exec(state)?.[1]);
		expect(minutes(await about())).toBeLessThan(minutes([drawing, ready]));
		await db.update(texts).set({ finishedAt: new Date(), request: { ...wish, drawing: 'cat' } });
		expect(await about()).toEqual(['cat', 'Read today · Letter']);
		await db.update(texts).set({ request: null, sources: ['https://www.example.org/a'] });
		expect((await about())[1]).toBe('Read today · example.org');
	});

	it('says when, on their calendar', async () => {
		const id = await round([]);
		const now = new Date('2026-12-24T12:00:00Z');
		const at = (createdAt: Date) => db.update(rounds).set({ createdAt }).where(eq(rounds.id, id));
		const when = async () => (await shown(now))[0]?.when;
		await at(now);
		expect(await when()).toBe('today');
		await at(new Date(now.getTime() - DAY));
		expect(await when()).toBe('yesterday');
		await at(new Date(now.getTime() - 4 * DAY));
		expect(await when()).toBe('20 December');
		await at(new Date(now.getTime() - 400 * DAY));
		expect(await when()).toBe('19 November 2025');
	});
});

describe('what is being made', () => {
	it('is announced until somebody has seen it', async () => {
		const id = await createRound(sam.courseId, { about: 'the past', mode: 'choose', length: 5 });
		const { promise, resolve } = Promise.withResolvers<void>();
		const write = async (report: (soFar: object) => void) => {
			report({ written: 0, of: 5 });
			await promise;
			await addExercises(id, [gap, gap]);
		};
		startWork({ kind: 'round', id, courseId: sam.courseId, size: 5 }, write, String);
		await expect.poll(news).toEqual([['the past', 'making']]);
		const [one] = await listNews(sam, clock());
		expect(one).toMatchObject({ what: '5 exercises', state: { takes: 60, written: 0, of: 5 } });
		resolve();
		await jobFinished(roundJob(id));
		expect(await news()).toEqual([['the past', 'ready']]);
		expect(await watchWork('round', id, true)).toEqual({ making: null, failure: null });
		expect(await news()).toEqual([]);
		expect((await listBegun(sam, clock()))[0]).toMatchObject({ state: { is: 'ready' }, isNew: false });
	});

	it('is news again for whoever has begun with the first few of it', async () => {
		const id = await createRound(sam.courseId, { about: 'the past', mode: 'choose', length: 3 });
		await addExercises(id, [gap]);
		const { promise, resolve } = Promise.withResolvers<void>();
		const write = () => promise.then(() => addExercises(id, [gap, gap]));
		startWork({ kind: 'round', id, courseId: sam.courseId, size: 3 }, write, String);
		await answerExercise((await findRound(sam.courseId, id))!, 1, 'soy');
		expect((await watchWork('round', id, true)).making).toMatchObject({ takes: 60 });
		expect(await news()).toEqual([['the past', 'making']]);
		expect((await listBegun(sam, clock()))[0]?.state).toEqual({ is: 'begun', done: 1, of: 3, left: 0 });
		resolve();
		await jobFinished(roundJob(id));
		expect(await news()).toEqual([['the past', 'ready']]);
	});

	it('says that the rest is missing when it was cut off after the first few', async () => {
		const id = await round(['soy']);
		await db.update(rounds).set({ length: 8 }).where(eq(rounds.id, id));
		await db.insert(works).values({ courseId: sam.courseId, kind: 'round', roundId: id, startedAt: new Date() });
		expect(await watchWork('round', id, true)).toEqual({ making: null, failure: CUT_OFF });
		expect((await listBegun(sam, clock()))[0]?.state).toEqual({ is: 'begun', done: 1, of: 8, left: 2 });
	});

	it('says why nothing came of it, and that it was cut off', async () => {
		const id = await addText(sam.courseId, { about: '[crash]', length: 'short' });
		const explain = () => 'Claude did not answer.';
		startWork({ kind: 'text', id, courseId: sam.courseId }, () => Promise.reject(new Error('No')), explain);
		await jobFinished(textJob(id));
		const failed = { is: 'failed', why: 'Claude did not answer.', canRetry: true };
		expect((await listNews(sam, clock()))[0]?.state).toEqual(failed);
		// As it is when the app has been started again: there is no end and no job.
		await db.update(works).set({ endedAt: null, failure: null });
		expect((await listNews(sam, clock()))[0]?.state).toEqual({ ...failed, why: CUT_OFF });
		startWriting({ id, courseId: sam.courseId, request: { about: 'cats', length: 'short' } });
		await jobFinished(textJob(id));
		expect((await news())[0]?.[1]).toBe('ready');
	});

	it('cannot be tried again without the files it was in', async () => {
		const id = await addText(sam.courseId);
		startWork({ kind: 'copy', id, courseId: sam.courseId }, () => Promise.reject(new Error('No')), () => 'No.');
		await jobFinished(textJob(id));
		expect((await listNews(sam, clock()))[0]?.state).toMatchObject({ is: 'failed', canRetry: false });
	});

	it('takes as long as four of five of its kind have taken here', async () => {
		expect([await timeFor('round', 8), await timeFor('clip'), await timeFor('text')]).toEqual([60, 75, 35]);
		const take = async (seconds: number, size: number) => {
			const roundId = await createRound(sam.courseId, { mode: 'choose' });
			const startedAt = new Date(Date.now() - 1000 * seconds);
			const row = { courseId: sam.courseId, kind: 'round', roundId, size, startedAt } as const;
			await db.insert(works).values({ ...row, endedAt: new Date() });
		};
		for (const seconds of [10, 20, 30, 40, 200]) await take(seconds, 8);
		expect(await timeFor('round', 8)).toBe(40);
		// One of another size is better than a guess, but not than one of the same.
		for (const seconds of [90, 90, 90, 90]) await take(seconds, 12);
		expect(await timeFor('round', 12)).toBe(90);
		expect(await timeFor('round', 8)).toBe(40);
		await db.update(works).set({ failure: 'No.' });
		expect(await timeFor('round', 8)).toBe(60);
	});

	it('does not say how far it is once it is over', async () => {
		const id = await round([]);
		startWork({ kind: 'round', id, courseId: sam.courseId, size: 8 }, async (report) => report({ written: 3, of: 8 }), String);
		await jobFinished(roundJob(id));
		expect((await watchWork('round', id, false)).making).toBeNull();
		await db.update(works).set({ startedAt: sql`now() - interval '20 days'` });
		expect(await news()).toEqual([]);
	});
});
