import { eq } from 'drizzle-orm';
import { beforeAll, beforeEach, expect, it } from 'vitest';
import type { Exercise } from '../exercises/types.ts';
import { countLevels } from '../words.ts';
import { clockIn } from './day.ts';
import { db, migrate } from './db.ts';
import { currentLearner, type Learner } from './learner.ts';
import { getPath, recordEvidence, setUnitState } from './path.ts';
import { addExercises, answerExercise, createRound, findRound } from './practice/rounds.ts';
import { countCanDos, countWords, daysToShow, listDays, listMistakesToShow } from './progress.ts';
import { levelsOf, listTraces, stopsOf } from './road.ts';
import { cards, clips, lessons, messages, mistakes, reviews, texts, users, words } from './schema.ts';
import { createUser, setLearningLanguage, setLevel, setNativeLanguage } from './users.ts';
import { addWords, listWords, setKnown } from './words/store.ts';

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;
const gap: Exercise = {
	...{ kind: 'gap', target: { name: 'ser' }, why: 'Because it is.', before: 'Yo ', after: ' de Polonia.' },
	...{ meaning: 'I am from Poland.', cue: '(ser)', options: ['es', 'soy', 'eres'], accepted: ['soy'] }
};

let sam: Learner;
let courseId: string;
beforeAll(migrate);
beforeEach(async () => {
	await db.delete(users);
	const user = await createUser('Sam', 'good-password');
	await setLearningLanguage(user!.id, 'es');
	await setNativeLanguage(user!.id, 'pl');
	await setLevel(user!.id, 'es', 'A1');
	sam = (await currentLearner(user!.id))!;
	courseId = sam.courseId;
});

async function lessonWith(said: string[], { unit = 'about-me', at = new Date() } = {}) {
	const [lesson] = await db.insert(lessons).values({ courseId, unit }).returning();
	const values = said.map((text) => ({ lessonId: lesson!.id, author: 'learner' as const, text, createdAt: at }));
	const rows = values.length ? await db.insert(messages).values(values).returning() : [];
	return { id: lesson!.id, messages: rows.map(({ id }) => id) };
}

/** A round of three, of which so many are answered, the first of them wrong. */
async function practise(answers: number, clipId?: string) {
	const id = await createRound(courseId, { clipId, unit: 'about-me', about: '', kind: null, mode: 'type' });
	await addExercises(id, [gap, gap, gap]);
	const round = (await findRound(courseId, id))!;
	for (let number = 1; number <= answers; number++)
		await answerExercise(round, number, number === 1 ? 'eres' : 'soy');
	return id;
}

it('looks back on whole weeks, and not on more than there were', () => {
	const now = new Date('2026-03-30T12:00:00Z');
	const clock = clockIn('Europe/Warsaw', now);
	const after = (days: number) => daysToShow(new Date(now.getTime() - days * DAY), clock);
	expect([0, 6, 7, 20, 400].map(after)).toEqual([7, 7, 14, 21, 35]);
});

it('counts what was done on the day it was done', async () => {
	// The clocks changed the day before, and a day ends at four.
	const clock = clockIn('Europe/Warsaw', new Date('2026-03-30T12:00:00Z'));
	expect((await listDays(courseId, clock, 7)).every(({ total }) => total === 0)).toBe(true);
	await lessonWith(['Hola', 'Adiós'], { at: new Date('2026-03-30T03:00:00Z') });
	await lessonWith(['Hola'], { at: new Date('2026-03-29T01:59:00Z') });
	await lessonWith(['Hola'], { at: new Date('2026-03-29T02:01:00Z') });
	await lessonWith(['Hola'], { at: new Date('2026-03-01T12:00:00Z') });
	await db.insert(texts).values([
		{ courseId, title: 'Read', finishedAt: new Date('2026-03-24T12:00:00Z') },
		{ courseId, title: 'Begun', readAt: new Date('2026-03-24T12:00:00Z') }
	]);
	await addWords(sam, [{ term: 'la mano' }], ['recognise']);
	const [card] = await db.select().from(cards);
	const answer = { cardId: card!.id, rating: 3, state: 'review' as const, interval: 3, took: 4000 };
	await db.insert(reviews).values([
		{ ...answer, at: new Date('2026-03-30T10:00:00Z') },
		{ ...answer, at: new Date('2026-03-30T11:00:00Z') }
	]);
	const all = Object.fromEntries((await listDays(courseId, clock, 7)).map(({ doing, ...rest }) => [doing, rest]));
	expect(all.lesson).toEqual({ days: [0, 0, 0, 0, 1, 1, 2], total: 4, extra: 0 });
	expect(all.reading).toMatchObject({ days: [1, 0, 0, 0, 0, 0, 0] });
	expect(all.words).toEqual({ days: [0, 0, 0, 0, 0, 0, 2], total: 2, extra: 8000 });
});

it('tells exercises about recordings from the others, and nobody else’s from theirs', async () => {
	const [clip] = await db.insert(clips).values({ courseId, title: 'En el bar' }).returning();
	await practise(2);
	await practise(1, clip!.id);
	const [message] = (await lessonWith(['Hola'])).messages;
	await db.update(messages).set({ takeId: crypto.randomUUID() }).where(eq(messages.id, message!));
	const days = async (id: string) =>
		(await listDays(id, clockIn('UTC'), 7)).map(({ total, extra }) => [total, extra]);
	expect(await days(courseId)).toEqual([[1, 1], [2, 0], [1, 0], [0, 0], [0, 0]]);
	const other = await createUser('Ola', 'good-password');
	await setLearningLanguage(other!.id, 'es');
	await setNativeLanguage(other!.id, 'pl');
	await setLevel(other!.id, 'es', 'A1');
	expect(await days((await currentLearner(other!.id))!.courseId)).toEqual([[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]]);
});

it('counts words like the list of words does', async () => {
	expect(await countWords(courseId)).toMatchObject({ all: 0, hard: 0, levels: { known: 0, saved: 0 } });
	const terms = ['uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'];
	const saved = await addWords(sam, terms.map((term) => ({ term })), ['recognise', 'produce']);
	const ids = saved.map((one) => one!.id);
	const set = (index: number, change: Partial<typeof cards.$inferInsert>) =>
		db.update(cards).set(change).where(eq(cards.wordId, ids[index]!));
	await set(0, { state: 'review', interval: 30 });
	await set(1, { state: 'review', interval: 8 });
	await set(2, { state: 'review', interval: 2, lapses: 4 });
	await set(3, { state: 'relearning', interval: 30 });
	await set(4, { state: 'new', suspended: true });
	const [one] = await db.select().from(cards).where(eq(cards.wordId, ids[5]!));
	await db.update(cards).set({ state: 'review', interval: 40 }).where(eq(cards.id, one!.id));
	const [half] = await db.select().from(cards).where(eq(cards.wordId, ids[6]!));
	await set(6, { state: 'new', suspended: true });
	await db.update(cards).set({ state: 'review', interval: 40, suspended: false }).where(eq(cards.id, half!.id));
	await set(7, { lapses: 9 });
	await setKnown(courseId, [ids[7]!], true);
	await db.delete(cards).where(eq(cards.wordId, ids[8]!));

	const list = await listWords(courseId);
	expect(await countWords(courseId)).toEqual({
		levels: countLevels(list),
		all: list.length,
		hard: list.filter(({ hard }) => hard).length
	});
	expect(countLevels(list)).toEqual({ saved: 3, learning: 3, familiar: 1, known: 3 });
	expect(await db.$count(words)).toBe(10);
});

it('tells what was shown from what they say they know', async () => {
	const show = (can: number, now: number) =>
		recordEvidence(courseId, [{ unit: 'first-words', can, how: 'produced', right: true }], now);
	for (const can of [0, 1]) for (const now of [Date.now() - DAY, Date.now()]) await show(can, now);
	await setUnitState(courseId, 'about-me', 'claimed');
	await setUnitState(courseId, 'numbers', 'skipped');
	const path = await getPath(sam);
	expect(countCanDos(path, 'A1')).toEqual([{ level: 'A1', of: 48, shown: 2, claimed: 3 }]);
	expect(countCanDos(path, 'B1').map(({ level, shown }) => [level, shown])).toEqual([['A1', 2], ['B1', 0]]);

	const stops = stopsOf(path, sam, 'A1');
	expect(stops.slice(0, 4).map(({ state }) => state)).toEqual(['now', 'claimed', 'skipped', null]);
	expect(stops[0]!.can.map(({ state }) => state)).toEqual(['shown', 'shown', 'open']);
	// Without the path nobody is anywhere, but what they have done stays.
	expect(stopsOf(path, { followPath: false }, 'A1').slice(0, 2).map(({ state }) => state)).toEqual([null, 'claimed']);
	expect(levelsOf(path)[0]).toEqual({ level: 'A1', of: 16, over: 2 });
});

it('lists what somebody did in a unit, the latest first', async () => {
	await lessonWith([]);
	await practise(0);
	await db.insert(texts).values({ courseId, title: '', unit: 'about-me' });
	expect((await listTraces(courseId, ['about-me'])).size).toBe(0);

	const lesson = await lessonWith(['Hola'], { at: new Date(Date.now() - 5 * HOUR) });
	const begun = await practise(1);
	await lessonWith(['Hola'], { unit: 'numbers' });
	const old = { courseId, unit: 'about-me', createdAt: new Date(Date.now() - 9 * HOUR) };
	const [text] = await db.insert(texts).values({ ...old, title: 'El gato' }).returning();
	const [clip] = await db.insert(clips).values({ ...old, title: 'En el bar' }).returning();
	await practise(3, clip!.id);
	const traces = (await listTraces(courseId, ['about-me', 'first-words'])).get('about-me')!;
	expect(traces.map(({ href, title, detail }) => [href, title, detail])).toEqual([
		[`/listening/${clip!.id}`, 'En el bar', '2 of 3 right'],
		[`/practice/${begun}`, 'Practice', '1 of 3'],
		[`/lessons/${lesson.id}`, 'About me', ''],
		[`/reading/${text!.id}`, 'El gato', 'Not finished']
	]);
});

it('does not give away what is held back until a lesson is over', async () => {
	const lesson = await lessonWith(['Son la una', 'Una problema']);
	const [first, second] = lesson.messages;
	const mistake = { courseId, wrong: 'son la una', right: 'es la una', why: 'One is one.' };
	await db.insert(mistakes).values([
		{ ...mistake, messageId: first! },
		{ ...mistake, messageId: second! },
		{ ...mistake, messageId: second!, wrong: 'una problema', right: 'un problema', isHeld: true }
	]);
	expect(await listMistakesToShow(courseId, 5)).toEqual([
		{ wrong: 'son la una', right: 'es la una', why: 'One is one.', times: 2 }
	]);
	await db.update(lessons).set({ reviewedUpTo: second! }).where(eq(lessons.id, lesson.id));
	expect((await listMistakesToShow(courseId, 5)).map(({ times }) => times)).toEqual([2, 1]);
	expect(await listMistakesToShow(courseId, 1)).toHaveLength(1);
});
