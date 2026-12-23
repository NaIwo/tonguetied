import { eq } from 'drizzle-orm';
import { beforeAll, beforeEach, expect, it } from 'vitest';
import type { Exercise } from '../exercises/types.ts';
import { firstOf } from '../today.ts';
import { db, migrate } from './db.ts';
import { currentLearner, type Learner } from './learner.ts';
import { addExercises, answerExercise, createRound, findRound } from './practice/rounds.ts';
import { addText, fillText, finishText, setPosition, unfinishedText } from './reading/store.ts';
import { clips, lessons, messages, texts, users } from './schema.ts';
import { listUnfinished, placeIn } from './today.ts';
import { createUser, setLearningLanguage, setLevel, setNativeLanguage } from './users.ts';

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

const shown = async (now?: number) =>
	(await listUnfinished(sam, undefined, now)).map(({ icon, title, detail }) => [icon, title, detail].join(': '));

/** A round of which one is answered. */
async function begin(clipId?: string) {
	const id = await createRound(sam.courseId, { clipId, unit: 'about-me', about: '', kind: null, mode: 'type' });
	await addExercises(id, [gap, gap, gap]);
	const round = (await findRound(sam.courseId, id))!;
	await answerExercise(round, 1, 'soy');
	return round;
}

async function write(title: string, pages: number) {
	const id = await addText(sam.courseId, { about: '', length: 'medium' });
	const page = Array.from({ length: 60 }, () => 'Una frase bastante corta sobre nada.').join(' ');
	await fillText(id, sam, { title, body: Array.from({ length: pages }, () => page).join('\n\n') });
	return id;
}

it('shows everything they are in the middle of, the latest first', async () => {
	expect(await shown()).toEqual([]);
	const text = await write('El gato', 3);
	await setPosition(text, 2);
	const round = await begin();
	const [clip] = await db
		.insert(clips)
		.values({ courseId: sam.courseId, title: 'En la cafetería', form: 'message' })
		.returning();
	await begin(clip!.id);
	const [lesson] = await db.insert(lessons).values({ courseId: sam.courseId, title: 'Food' }).returning();
	expect(await shown()).toEqual([
		'listening: En la cafetería: Recording, 1 of 3',
		'practice: About me: Practice, 1 of 3',
		expect.stringMatching(/^reading: El gato: Text, 2 of \d$/)
	]);

	await db.insert(messages).values({ lessonId: lesson!.id, author: 'learner', text: 'Hola' });
	expect((await shown())[0]).toBe('lessons: Food: Lesson');

	for (const number of [2, 3]) await answerExercise(round, number, 'soy');
	await finishText(text);
	expect((await shown()).map((one) => one.split(':')[0])).toEqual(['lessons', 'listening']);
});

it('goes on with the text they had open last, not with the one they got last', async () => {
	const book = await write('Un libro', 3);
	const story = await write('El gato', 1);
	expect((await unfinishedText(sam.courseId, new Date(0)))?.id).toBe(story);
	await setPosition(book, 2);
	expect((await unfinishedText(sam.courseId, new Date(0)))?.id).toBe(book);
	await finishText(book);
	expect((await unfinishedText(sam.courseId, new Date(0)))?.id).toBe(story);
});

it('puts what is for a unit that is over after the rest', async () => {
	await write('El gato', 3);
	await begin();
	const order = async (isOver?: (unit: string) => boolean) =>
		(await listUnfinished(sam, isOver)).map(({ way, isOver }) => [way, isOver]);
	expect(await order()).toEqual([['practice', false], ['reading', false]]);
	expect(await order((unit) => unit === 'about-me')).toEqual([['reading', false], ['practice', true]]);
});

it('lets go of what nobody comes back to', async () => {
	await write('El gato', 1);
	await begin();
	expect(await shown(Date.now() + 13 * DAY)).toHaveLength(2);
	expect(await shown(Date.now() + 15 * DAY)).toEqual([]);
	await db.update(texts).set({ readAt: new Date(Date.now() + 10 * DAY) }).where(eq(texts.title, 'El gato'));
	expect(await shown(Date.now() + 15 * DAY)).toHaveLength(1);
});

it('has one thing to press first: reviews, what to say again, what is open, the unit', () => {
	const open = { isOver: false };
	const nothing = { toReview: 0, hasReviewed: false, aloud: null, unfinished: [], nextLevel: null };
	expect(firstOf({ ...nothing, toReview: 3, aloud: 1, unfinished: [open], nextLevel: 'A2' })).toBe('review');
	// The rest of a pile can wait.
	const some = { ...nothing, toReview: 171, hasReviewed: true };
	expect(firstOf({ ...some, unfinished: [open] })).toBe('unfinished');
	expect(firstOf(some)).toBe('unit');
	expect(firstOf({ ...nothing, aloud: 1, unfinished: [open] })).toBe('aloud');
	expect(firstOf({ ...nothing, unfinished: [open], nextLevel: 'A2' })).toBe('unfinished');
	// Nobody is sent back into a unit that is over.
	const over = { isOver: true };
	expect(firstOf({ ...nothing, unfinished: [over] })).toBe('unit');
	expect(firstOf({ ...nothing, unfinished: [open, over] })).toBe('unfinished');
	expect(firstOf({ ...nothing, nextLevel: 'A2' })).toBe('level');
	expect(firstOf(nothing)).toBe('unit');
});

it('says how far somebody is, unless they have not begun or only what comes back is left', () => {
	expect([placeIn(0, 8), placeIn(3, 8), placeIn(8, 8)]).toEqual(['', '3 of 8', '']);
});
