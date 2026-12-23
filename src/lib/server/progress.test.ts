import { eq, isNotNull } from 'drizzle-orm';
import { beforeAll, beforeEach, expect, it } from 'vitest';
import type { Exercise } from '../exercises/types.ts';
import { chaptersOf, findUnit, type Chapter } from '../path.ts';
import { countLevels } from '../words.ts';
import { clockIn, type Clock } from './day.ts';
import { db, migrate } from './db.ts';
import { currentLearner, listOpenMistakes, type Learner } from './learner.ts';
import { getPath, recordEvidence, setUnitState } from './path.ts';
import { addExercises, answerExercise, createRound, findRound } from './practice/rounds.ts';
import { barsFor, countCanDos, countGained, countWords, daysToShow, listDays, listKnown } from './progress.ts';
import { contentOf, levelsOf, listTraces, stopsOf } from './road.ts';
import { cards, clips, exercises, lessons, messages, mistakes, reviews, texts, users, words } from './schema.ts';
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
	await db.insert(messages).values({ lessonId: lesson!.id, author: 'teacher', text: 'Hola', createdAt: at });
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

const lastDays = (clock: Clock, days = 7) =>
	Array.from({ length: days }, (_, index) => clock.startOfDay(index + 1 - days));

it('has a bar for each day, or for so many weeks that there are not too many', () => {
	const now = new Date('2026-03-30T12:00:00Z');
	const clock = clockIn('Europe/Warsaw', now);
	const after = (days: number, isAll = true) => {
		const { starts, step, hasMore } = barsFor(new Date(now.getTime() - days * DAY), clock, isAll);
		// The last one has today in it, and the first one the day it began.
		expect(clock.daysSince(starts.at(-1)!)).toBe(step - 1);
		if (isAll) expect(clock.daysSince(starts[0]!)).toBeGreaterThanOrEqual(days);
		return [starts.length, step, hasMore];
	};
	expect([after(3), after(34), after(35), after(220)]).toEqual([[7, 1, false], [35, 1, false], [6, 7, true], [32, 7, true]]);
	expect(after(220, false)).toEqual([35, 1, true]);
	expect(after(1500)).toEqual([43, 35, true]);
	expect(clock.dateOf(clock.startOfDay()).toISOString()).toBe('2026-03-30T00:00:00.000Z');
	// The same day on the calendar, although it began the day before in UTC.
	const far = clockIn('Pacific/Auckland', new Date('2026-03-30T20:00:00Z'));
	expect(far.dateOf(far.startOfDay()).toISOString()).toBe('2026-03-31T00:00:00.000Z');
});

it('counts what was done on the day it was done', async () => {
	// The clocks changed the day before, and a day ends at four.
	const clock = clockIn('Europe/Warsaw', new Date('2026-03-30T12:00:00Z'));
	expect((await listDays(courseId, lastDays(clock))).every(({ total }) => total === 0)).toBe(true);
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
	const all = Object.fromEntries((await listDays(courseId, lastDays(clock))).map(({ doing, ...rest }) => [doing, rest]));
	expect(all.lesson).toEqual({ days: [0, 0, 0, 0, 1, 1, 2], total: 4, extra: 0 });
	expect(all.reading).toMatchObject({ days: [1, 0, 0, 0, 0, 0, 0] });
	expect(all.words).toEqual({ days: [0, 0, 0, 0, 0, 0, 2], total: 2, extra: 8000 });
});

it('tells exercises about recordings from the others, and nobody else’s from theirs', async () => {
	const [clip] = await db.insert(clips).values({ courseId, title: 'En el bar' }).returning();
	await practise(2);
	await practise(1, clip!.id);
	const [again] = await db.select().from(exercises).where(isNotNull(exercises.result));
	const { id: _, ...rest } = again!;
	await db.insert(exercises).values({ ...rest, number: 90, content: { ...rest.content, again: true } });
	const [message] = (await lessonWith(['Hola'])).messages;
	await db.update(messages).set({ takeId: crypto.randomUUID() }).where(eq(messages.id, message!));
	const days = async (id: string) =>
		(await listDays(id, lastDays(clockIn('UTC')))).map(({ total, extra }) => [total, extra]);
	expect(await days(courseId)).toEqual([[1, 1], [2, 1], [1, 0], [0, 0], [0, 0]]);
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
	await recordEvidence(courseId, [{ unit: 'at-the-cafe', can: 0, how: 'produced', right: true }]);
	await setUnitState(courseId, 'about-me', 'claimed');
	await setUnitState(courseId, 'numbers', 'skipped');
	const path = await getPath(sam);
	expect(countCanDos(path, 'A1')).toEqual([{ level: 'A1', of: 91, shown: 2, begun: 1, claimed: 3 }]);
	expect(countCanDos(path, 'B1').map(({ level, shown }) => [level, shown])).toEqual([['A1', 2], ['B1', 0]]);

	const [{ units }] = chaptersOf('A1') as [Chapter];
	const stops = stopsOf(path, sam, units);
	expect(stops.map(({ state }) => state)).toEqual(['now', 'claimed', null, 'skipped', null, null]);
	expect(stops.map(({ isReview }) => isReview)).toEqual([false, false, false, false, false, true]);
	expect(stops[0]!.can.map(({ state }) => state)).toEqual(['shown', 'shown', 'open']);
	// Without the path nobody is anywhere, but what they have done stays.
	expect(stopsOf(path, { followPath: false }, units).slice(0, 2).map(({ state }) => state)).toEqual([null, 'claimed']);
	expect(levelsOf(path)[0]).toEqual({ level: 'A1', of: 30, over: 1, skipped: 1 });
});

it('says what a stop holds, in the language they learn', () => {
	const numbers = contentOf(findUnit('numbers')!, 'pl');
	expect(numbers.words.length).toBeGreaterThan(1);
	expect(numbers.grammar.join(' ')).toContain('dwa lata');
	expect(numbers.reviews).toEqual([]);
	expect(contentOf(findUnit('a-first-conversation')!, 'pl')).toEqual({
		reviews: ['First words', 'About me', 'How it sounds', 'Numbers and details', 'At the café'],
		words: [],
		grammar: [],
		sounds: []
	});
});

it('lists what somebody did in a unit, the latest first', async () => {
	await lessonWith([]);
	await practise(0);
	await db.insert(texts).values([{ courseId, title: '', unit: 'about-me' }, { courseId, title: 'Not opened', unit: 'about-me' }]);
	await db.insert(clips).values({ courseId, title: 'Not heard', unit: 'about-me' });
	expect((await listTraces(courseId, ['about-me'])).size).toBe(0);

	const lesson = await lessonWith(['Hola'], { at: new Date(Date.now() - 5 * HOUR) });
	const begun = await practise(1);
	await lessonWith(['Hola'], { unit: 'numbers' });
	const old = { courseId, unit: 'about-me', createdAt: new Date(Date.now() - 9 * HOUR) };
	const [text] = await db.insert(texts).values({ ...old, title: 'El gato', readAt: old.createdAt }).returning();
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
	const listed = async () =>
		(await listOpenMistakes(courseId, undefined, true)).map(({ ids, right, why }) => [right, why, ids.length]);
	// The same mistake again, held back with another explanation, says nothing yet either.
	await db.insert(mistakes).values({ ...mistake, messageId: second!, why: 'Held.', isHeld: true });
	// However many are held back, the others are there.
	const many = Array.from({ length: 20 }, (_, index) => ({ ...mistake, wrong: `mal ${index}`, messageId: second!, isHeld: true }));
	await db.insert(mistakes).values(many);
	expect(await listed()).toEqual([['es la una', 'One is one.', 2]]);
	expect(await listOpenMistakes(courseId)).toHaveLength(15);
	await db.update(lessons).set({ reviewedUpTo: second! }).where(eq(lessons.id, lesson.id));
	expect(await listed()).toHaveLength(15);
});

it('knows how many words were known when', async () => {
	const at = (day: number) => new Date(Date.UTC(2026, 0, day));
	const change = (word: string, card: string, day: number, isLong: boolean) => ({ word, card, at: at(day), isLong });
	const changes = [
		change('a', 'a1', 1, true),
		change('b', 'b1', 2, false),
		change('b', 'b1', 4, true),
		// Asked the other way round too, it is not known until that is.
		change('a', 'a2', 6, false),
		change('a', 'a2', 8, true),
		change('b', 'b1', 9, false)
	];
	expect(countGained(changes, [1, 3, 5, 7, 8, 10].map(at))).toEqual([0, 0, 1, 0, 1, 0]);
	expect(countGained([], [at(1)])).toEqual([0]);

	const now = new Date();
	const ago = (days: number) => new Date(now.getTime() - days * DAY);
	const saved = await addWords(sam, ['uno', 'dos', 'tres', 'cuatro'].map((term) => ({ term })), ['recognise']);
	const ids = saved.map((one) => one!.id);
	await db.update(words).set({ createdAt: ago(30) }).where(eq(words.courseId, courseId));
	const answers = async (word: string, ...all: [days: number, interval: number][]) => {
		const interval = all.at(-1)![1];
		const [card] = await db.update(cards).set({ state: 'review', interval }).where(eq(cards.wordId, word)).returning();
		await db.insert(reviews).values(
			all.map(([days, interval]) => ({ cardId: card!.id, at: ago(days), rating: 3, state: 'review' as const, interval }))
		);
	};
	await answers(ids[0]!, [20, 3], [12, 9], [4, 30]);
	await answers(ids[1]!, [19, 25]);
	// Nobody knows since when: from Anki without its reviews, and by what they say.
	await db.update(cards).set({ state: 'review', interval: 60 }).where(eq(cards.wordId, ids[2]!));
	await db.update(words).set({ createdAt: ago(10) }).where(eq(words.id, ids[2]!));
	await setKnown(courseId, [ids[3]!], true);
	const { levels } = await countWords(courseId);
	expect(levels.known).toBe(4);
	expect(await listKnown(courseId, [25, 15, 8, 1].map(ago), levels.known)).toEqual([1, 2, 3, 4, 4]);
	expect(await listKnown(courseId, [25].map(ago), 0)).toEqual([0, 0]);
});

it('says nothing about what others do, or the same person in another language', async () => {
	const other = await createUser('Ola', 'good-password');
	const theirs: Learner[] = [];
	for (const [id, language] of [[other!.id, 'es'], [sam.userId, 'it']] as const) {
		await setLearningLanguage(id, language);
		await setNativeLanguage(id, 'pl');
		await setLevel(id, language, 'A1');
		theirs.push((await currentLearner(id))!);
	}
	const mine = courseId;
	for (const learner of theirs) {
		expect(learner.courseId).not.toBe(mine);
		courseId = learner.courseId;
		const lesson = await lessonWith(['Hola']);
		await practise(2);
		const [clip] = await db.insert(clips).values({ courseId, title: 'En el bar', unit: 'about-me' }).returning();
		await practise(1, clip!.id);
		const now = new Date();
		await db.insert(texts).values({ courseId, title: 'El gato', unit: 'about-me', readAt: now, finishedAt: now });
		const messageId = lesson.messages[0]!;
		await db.insert(mistakes).values({ courseId, messageId, wrong: 'a', right: 'b', why: 'c' });
		const [word] = await addWords(learner, [{ term: 'uno' }], ['recognise']);
		const [card] = await db.update(cards).set({ state: 'review', interval: 30 }).where(eq(cards.wordId, word!.id)).returning();
		await db.insert(reviews).values({ cardId: card!.id, rating: 3, state: 'review', interval: 30 });
		expect((await listTraces(courseId, ['about-me'])).get('about-me')).toHaveLength(4);
		expect((await listDays(courseId, lastDays(clockIn('UTC')))).map(({ total }) => total)).toEqual([1, 2, 1, 1, 1]);
	}
	courseId = mine;
	expect((await listTraces(mine, ['about-me'])).size).toBe(0);
	expect((await listDays(mine, lastDays(clockIn('UTC')))).map(({ total }) => total)).toEqual([0, 0, 0, 0, 0]);
	expect((await countWords(mine)).all).toBe(0);
	expect(await listKnown(mine, [new Date(Date.now() - DAY)], 0)).toEqual([0, 0]);
	expect(await listOpenMistakes(mine, undefined, true)).toEqual([]);
});
