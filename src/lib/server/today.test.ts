import { eq } from 'drizzle-orm';
import type { Cookies } from '@sveltejs/kit';
import { beforeAll, beforeEach, expect, it } from 'vitest';
import type { Exercise } from '../exercises/types.ts';
import { db, migrate } from './db.ts';
import { clockIn } from './day.ts';
import { currentLearner, type Learner } from './learner.ts';
import { addGuide } from './learn/store.ts';
import { setUnitState } from './path.ts';
import { addExercises, answerExercise, createRound, findRound } from './practice/rounds.ts';
import { clips, guides, lessons, messages, rounds, texts, users } from './schema.ts';
import { getToday } from './today.ts';
import { createUser, setLearningLanguage, setLevel, setNativeLanguage } from './users.ts';
import { firstOf, type Day } from './ways.ts';
import { addWords } from './words/store.ts';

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

const cookies = { get: () => undefined } as unknown as Cookies;
/** Today, or so many days from now. */
const look = async (days = 0, learner = sam) =>
	getToday(learner, cookies, clockIn('UTC', new Date(Date.now() + days * DAY)));
const titles = async (days = 0) => (await look(days)).offers.map(({ title }) => title);

/** A round of which so many of three are answered. */
async function practise(answered: number, unit = 'first-words') {
	const id = await createRound(sam.courseId, { unit, about: '', kind: null, mode: 'type' });
	await addExercises(id, [gap, gap, gap]);
	const round = (await findRound(sam.courseId, id))!;
	for (let number = 1; number <= answered; number++) await answerExercise(round, number, 'soy');
	if (answered === 3) await db.update(rounds).set({ finishedAt: new Date() }).where(eq(rounds.id, id));
	return id;
}
/** A lesson of which only the last question is not reviewed, as after they have left it. */
async function talk(unit: string | null, isOver: boolean) {
	const [lesson] = await db.insert(lessons).values({ courseId: sam.courseId, unit, title: 'Hola' }).returning();
	const said = async (author: 'teacher' | 'learner', text: string) =>
		(await db.insert(messages).values({ lessonId: lesson!.id, author, text }).returning())[0]!.id;
	const answer = await said('learner', 'Soy Sam');
	const question = await said('teacher', 'Very good.\n\nAnd **where** are you from?');
	await db.update(lessons).set({ reviewedUpTo: isOver ? question : answer }).where(eq(lessons.id, lesson!.id));
	return lesson!.id;
}
/** All steps of the first topic, though not everything in it is shown. */
async function finishTopic() {
	const about = { courseId: sam.courseId, unit: 'first-words' };
	const finishedAt = new Date();
	await db.insert(guides).values({ ...about, finishedAt });
	await talk('first-words', true);
	await practise(3);
	const [clip] = await db.insert(clips).values(about).returning();
	await db.insert(rounds).values({ ...about, clipId: clip!.id, mode: 'choose', finishedAt });
	await db.insert(texts).values({ ...about, title: 'Hola', finishedAt });
}
const save = (count: number) =>
	addWords(
		sam,
		Array.from({ length: count }, (_, index) => ({ term: `palabra${index}`, meaning: 'word' })),
		['recognise']
	);

it('puts what does not wait first, and says no more than three things', () => {
	type One = { isOver: boolean; name?: string };
	const quiet: Day<One> = {
		...{ words: 0, hasReviewed: false, aloud: 0, begun: [], steps: ['practice', 'listening', 'reading'] },
		...{ isOpen: false, isLevelOver: false, isAway: false, finished: 0 }
	};
	const order = (day: Partial<Day<One>>) =>
		firstOf({ ...quiet, ...day }).map((one) => (one.is === 'step' ? one.way : one.is));
	const open = { isOver: false };
	const over = { isOver: true };
	expect(order({})).toEqual(['practice', 'listening', 'reading']);
	expect(order({ words: 14, begun: [open] })).toEqual(['words', 'begun', 'practice']);
	// A few words are no reason to begin with them.
	expect(order({ words: 3, begun: [open] })).toEqual(['begun', 'words', 'practice']);
	expect(order({ words: 3, steps: [] })).toEqual(['words']);
	// The open step of their topic is what the whole app leads to.
	expect(order({ words: 14, isOpen: true })).toEqual(['practice', 'words', 'listening']);
	expect(order({ words: 14, isOpen: true, begun: [open] })).toEqual(['begun', 'words', 'practice']);
	// They have gone over enough of the pile, so the rest comes last.
	expect(order({ words: 170, hasReviewed: true })).toEqual(['practice', 'listening', 'reading']);
	expect(order({ words: 170, hasReviewed: true, steps: ['lesson'] })).toEqual(['lesson', 'words']);
	// Whoever comes back goes on where they were.
	expect(order({ words: 170, isAway: true, begun: [open] })).toEqual(['begun', 'words', 'practice']);
	expect(order({ words: 170, isAway: true })).toEqual(['practice', 'words', 'listening']);
	// Nobody is sent back into a topic that is over.
	expect(order({ begun: [over] })).toEqual(['practice', 'begun', 'listening']);
	expect(order({ aloud: 2 })).toEqual(['practice', 'aloud', 'listening']);
	expect(order({ isLevelOver: true, steps: [], begun: [over] })).toEqual(['level', 'begun']);
	// Three things are a day, unless something does not wait.
	expect(order({ finished: 3 })).toEqual(['enough']);
	expect(order({ finished: 3, words: 2 })).toEqual(['words']);
	expect(order({ finished: 3, begun: [over] })).toEqual(['enough', 'begun']);
	expect(order({ finished: 3, words: 40, hasReviewed: true })).toEqual(['enough']);
	expect(order({ finished: 3, begun: [open] })[0]).toBe('begun');
	// Without Claude nothing new can begin.
	expect(order({ steps: [] })).toEqual([]);
});

it('tells somebody new what their first lesson is', async () => {
	const { offers, topic, isNew, missing } = await look();
	expect({ isNew, missing }).toEqual({ isNew: true, missing: null });
	expect(offers[0]).toMatchObject({
		kicker: 'Your first lesson',
		title: 'Say hello and goodbye',
		text: 'First you see a few phrases and one rule. Then you try them.',
		...{ minutes: 7, button: 'Start learning', href: null },
		form: { action: '/learn?/start', fields: { unit: 'first-words' } }
	});
	expect(offers.slice(1).map(({ title, detail, minutes }) => [title, detail, minutes])).toEqual([
		['Talk with your teacher', 'First words', 10],
		['Practise what you learned', '8 exercises', 5]
	]);
	expect(topic).toMatchObject({ title: 'First words', now: 'learn' });
});

it('leads from step to step, and never makes a second one of what is there', async () => {
	const guide = await addGuide(sam.courseId, 'first-words', 'choose');
	await db.update(guides).set({ finishedAt: new Date() }).where(eq(guides.id, guide!.id));
	expect((await look()).offers[0]).toMatchObject({
		...{ kicker: 'First words · step 2 of 5', title: 'Talk with your teacher' }
	});
	await talk('first-words', true);
	const [first] = (await look()).offers;
	expect(first).toMatchObject({
		...{ kicker: 'First words · step 3 of 5', title: 'Practise what you learned', button: 'Start 8 exercises' },
		href: null
	});
	// Asked for, and not begun with.
	const round = await practise(0);
	expect((await look()).offers[0]).toMatchObject({ button: 'Go on practising', href: `/practice/${round}` });
});

it('goes on with what they were in the middle of', async () => {
	const lesson = await talk('first-words', false);
	const { offers, topic } = await look(1);
	expect(offers[0]).toMatchObject({
		...{ kicker: 'You stopped here yesterday', title: 'Hola', text: 'And where are you from?' },
		...{ button: 'Go on talking', href: `/lessons/${lesson}` }
	});
	expect(offers[1]?.title).toBe('Practise what you learned');
	expect(topic?.now).toBe('lesson');
	// However long it was: it is still the last thing they did.
	expect((await look(30)).offers[0]?.kicker).toMatch(/^You stopped here on \d+ \w+$/);
	await practise(1);
	expect((await look()).offers[0]).toMatchObject({
		...{ kicker: 'You are in the middle of this', text: '1 of 3 done', minutes: 1 },
		detail: 'Practice · 1 of 3 done · today'
	});
});

it('has the words first while they are many and no step is open, and never more than a set of them', async () => {
	await save(3);
	expect(await titles()).toEqual([expect.stringMatching(/^Say hello/), 'Learn 3 new words', 'Talk with your teacher']);
	await save(12);
	expect((await titles()).slice(0, 2)).toEqual([expect.stringMatching(/^Say hello/), 'Learn 12 new words']);
	await finishTopic();
	expect((await look()).offers[0]).toMatchObject({ title: 'Learn 12 new words', href: '/words/review' });
});

it('does not call new what a guided lesson has shown', async () => {
	const phrases = ['¡Hola!', '¡Adiós!'].map((text) => ({ text, means: 'x', when: '' }));
	await db.insert(guides).values({ courseId: sam.courseId, unit: 'first-words', parts: [{ is: 'phrases', phrases }], seen: 1, finishedAt: new Date() });
	await addWords(sam, phrases.map(({ text }) => ({ term: text, meaning: 'x', kind: 'phrase' as const })), ['recognise']);
	expect((await look()).offers[1]).toMatchObject({ title: 'Go over 2 phrases', button: 'Go over them' });
	await save(1);
	expect((await look()).offers[1]?.title).toBe('Learn 3 new words');
});

it('has an end', async () => {
	await talk('first-words', true);
	await practise(3);
	expect(await titles()).toHaveLength(3);
	await practise(3);
	const { offers } = await look();
	expect(offers).toEqual([
		expect.objectContaining({
			...{ title: 'That was today.', text: 'The next step is waiting: listen to a recording.' },
			...{ button: 'Go on anyway', isQuiet: true }
		})
	]);
	// Tomorrow is another day.
	expect(await titles(1)).toHaveLength(3);
});

it('says that a topic is over, and what comes next', async () => {
	await talk('first-words', true);
	await setUnitState(sam.courseId, 'first-words', 'done');
	expect((await look()).offers[0]).toMatchObject({
		...{ kicker: 'First words: you can do it all.', title: 'Next: About me', button: 'Go to the next topic' }
	});
	await talk('about-me', true);
	expect((await look()).offers[0]?.kicker).toBe('About me · step 3 of 5');
});

it('has something to do for those without a path', async () => {
	const { offers, topic } = await look(0, { ...sam, followPath: false });
	expect(topic).toBeNull();
	expect(offers.map(({ title }) => title)).toEqual([
		'Talk about your day',
		'Practise a bit of everything',
		'Listen to a recording'
	]);
	expect(offers.every(({ kicker }) => !kicker)).toBe(true);
});
