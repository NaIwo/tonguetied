import type { Cookies } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { findUnit } from '../../path.ts';
import { describeKnown } from '../beginner.ts';
import { closeDb, db, migrate } from '../db.ts';
import { jobFinished, lastFailure } from '../jobs.ts';
import { countMistakes, currentLearner, listOpenMistakes, rememberSaid, type Learner } from '../learner.ts';
import { cards, exercises, hardWords, messages, mistakes, rounds, users, words, works } from '../schema.ts';
import { createLesson } from '../teacher/lessons.ts';
import {
	createUser,
	setLearningLanguage,
	setLevel,
	setModels,
	setNativeLanguage,
	setPracticeSettings
} from '../users.ts';
import { aloudDue } from './aloud.ts';
import { knownFor, roundPrompt, roundRequest } from './prompts.ts';
import { YOUR_MISTAKES, YOUR_WORDS } from '../../begun.ts';
import { answerExercise, exercisesOf, findRound, readRound, roundJob } from './rounds.ts';
import { beginRound, isWritten, judgeAnswer, kindsFor, newRound, planKinds, startRound } from './writer.ts';

let sam: Learner;

/** Whether somebody listens to them. */
let listens = false;
vi.mock('./prompts.ts', { spy: true });
vi.mock('../ear/judge.ts', () => ({ canJudge: async () => listens }));

beforeAll(migrate);
beforeEach(async () => {
	listens = false;
	vi.spyOn(console, 'warn').mockImplementation(() => {});
	await db.delete(users);
	const user = await createUser('sam', 'password-1');
	if (!user) throw new Error('No user');
	await setNativeLanguage(user.id, 'pl');
	await setLearningLanguage(user.id, 'es');
	await setLevel(user.id, 'es', 'A1');
	const learner = await currentLearner(user.id);
	if (!learner) throw new Error('No learner');
	sam = learner;
});
afterAll(async () => {
	await db.delete(users);
	await closeDb();
});

async function write(asked: Partial<Parameters<typeof newRound>[1]> = {}) {
	const id = await newRound(sam, { about: '', kind: null, mode: 'type', ...asked });
	const round = await findRound(sam.courseId, id);
	if (!round) throw new Error('No round');
	startRound(round);
	await jobFinished(roundJob(id));
	return round;
}

async function say(wrong: string, right: string) {
	const { id: lessonId } = await createLesson(sam.courseId);
	const said = { lessonId, author: 'learner' as const, text: wrong };
	const [message] = await db.insert(messages).values(said).returning({ id: messages.id });
	const mistake = { courseId: sam.courseId, messageId: message?.id, wrong, right, why: 'x' };
	await db.insert(mistakes).values(mistake);
}

describe('which kinds a round has', () => {
	const plan: Parameters<typeof planKinds>[0] = {
		...{ level: 'B1', mode: 'type', kind: null, unwanted: [] },
		...{ length: 8, onlyMistakes: false }
	};

	it('mixes a few kinds, or has the one that was asked for', () => {
		const kinds = planKinds(plan);
		expect(kinds).toHaveLength(8);
		expect(new Set(kinds).size).toBe(4);
		expect(kinds).toContain('gap');
		expect(planKinds({ ...plan, kind: 'guess', length: 5 })).toEqual(Array(5).fill('guess'));
	});

	it('leaves out what is too hard or unwanted', () => {
		expect(new Set(planKinds({ ...plan, level: 'A1' }))).toEqual(new Set(['reply', 'gap', 'build']));
		const unwanted = ['gap', 'reply'] as const;
		expect(new Set(planKinds({ ...plan, level: 'A1', unwanted }))).toEqual(new Set(['build']));
		expect(kindsFor('A1', unwanted).map(({ kind }) => kind)).toEqual(['build']);
	});

	it('never has none', () => {
		const unwanted = kindsFor('C1').map(({ kind }) => kind);
		expect(planKinds({ ...plan, unwanted })).toEqual(Array(8).fill('gap'));
	});

	it('comes back to mistakes with kinds that can', () => {
		for (let i = 0; i < 20; i++)
			for (const kind of planKinds({ ...plan, mode: 'choose', onlyMistakes: true }))
				expect(['gap', 'build', 'fix', 'change', 'say']).toContain(kind);
	});
});

it('writes a round for the unit they are on', async () => {
	await setPracticeSettings(sam.userId, { roundLength: 5 });
	const round = await write();
	expect(round.unit).toBeTruthy();
	const shown = await readRound(round);
	expect(shown).toHaveLength(5);
	const contents = await exercisesOf(round.id);
	expect(contents.some(({ more }) => more?.said === 'Soy Eva.')).toBe(true);
	expect(lastFailure(roundJob(round.id))).toBeNull();
});

it('leaves the unit alone when they ask for something else', async () => {
	expect((await write({ about: 'the time' })).unit).toBeNull();
	expect((await write({ kind: 'gap' })).unit).toBeTruthy();
});

it('knows which mistake an exercise is about', async () => {
	const mistake = { courseId: sam.courseId, wrong: 'yo es', right: 'yo soy', why: 'x' };
	await db.insert(mistakes).values([mistake, mistake]);
	const round = await write({ about: YOUR_MISTAKES, kind: 'gap' });
	const [first] = await readRound(round);
	await answerExercise(round, first?.number ?? 0, 'soy');
	const [done] = await readRound(round);
	const [open] = await listOpenMistakes(sam.courseId);
	expect(open?.ids).toHaveLength(2);
	expect(done?.result && done.exercise.target.mistakes?.toSorted()).toEqual(open?.ids.toSorted());
});

it('begins with exercises of its own, and Claude writes fewer', async () => {
	await setPracticeSettings(sam.userId, { roundLength: 6 });
	await setLevel(sam.userId, 'es', 'A2');
	await say('soy cansado hoy', 'estoy cansado hoy');
	await say('soy triste ahora', 'estoy triste ahora');
	const learner = await currentLearner(sam.userId);
	if (!learner) throw new Error('No learner');
	const id = await newRound(learner, { about: YOUR_MISTAKES, kind: null, mode: 'type' });
	const round = await findRound(sam.courseId, id);
	if (!round) throw new Error('No round');
	const own = await readRound(round);
	expect(own.map((one) => !one.result && one.asked.kind)).toEqual(['fix', 'fix']);

	// Claude fails, but what is there stays, and trying again adds the rest.
	vi.spyOn(console, 'error').mockImplementation(() => {});
	await setModels(sam.userId, 'sonnet', 'no-exercises');
	startRound(round);
	await jobFinished(roundJob(id));
	expect(lastFailure(roundJob(id))).toBeTruthy();
	for (const { number } of own) await answerExercise(round, number, '0\nestoy');
	expect((await findRound(sam.courseId, id))?.finishedAt).toBeTruthy();
	await setModels(sam.userId, 'sonnet', 'sonnet');
	startRound(round);
	await jobFinished(roundJob(id));
	expect(await readRound(round)).toHaveLength(6);
	expect((await findRound(sam.courseId, id))?.finishedAt).toBeNull();
});

describe('a round about their words', () => {
	const TERMS = ['playa', 'cocina', 'mesa', 'silla', 'puerta', 'ventana'];
	const add = async (terms: string[]) => {
		for (const term of terms) {
			const word = { courseId: sam.courseId, term: `la ${term}`, key: term, meaning: `my${term}`, kind: 'noun' as const };
			const [{ id: wordId } = { id: '' }] = await db.insert(words).values(word).returning({ id: words.id });
			await db.insert(cards).values({ wordId, direction: 'recognise' });
		}
	};
	const begin = async (length: number) => {
		const id = (await beginRound(sam, { about: YOUR_WORDS, kind: null, mode: 'choose', length })) ?? '';
		await jobFinished(roundJob(id));
		return (await db.select().from(exercises).where(eq(exercises.roundId, id)).orderBy(exercises.number)).map(
			({ content }) => content.target.name
		);
	};

	it('is there at once if there are enough of them, each of them once', async () => {
		await setModels(sam.userId, 'crash', 'crash');
		await add(TERMS);
		const names = await begin(5);
		expect(new Set(names).size).toBe(5);
		// Nobody has asked Claude.
		expect(await db.select().from(works)).toEqual([]);
		// The one that did not come has its turn next.
		expect(await begin(5)).toContain(TERMS.find((one) => !names.includes(one)));
	});

	it('is filled up by Claude if there are only a few', async () => {
		await add(['playa', 'cocina']);
		const names = await begin(5);
		expect(names.slice(0, 2).toSorted()).toEqual(['cocina', 'playa']);
		expect(names).toHaveLength(5);
	});
});

it('fills a round about a few mistakes up with their topic', async () => {
	await say('soy cansado hoy mismo', 'estoy muy cansado hoy');
	await write({ about: YOUR_MISTAKES, length: 8 });
	const request = vi.mocked(roundRequest).mock.results.at(-1)?.value as string;
	expect(request).toContain('in each of the first 2 exercises. The others are about the unit');
	expect(request).toContain('which the rest of the round is about');
	expect(request).toContain('should be "estoy muy cansado hoy"');
	expect(request).toContain('[Write 8 exercises]');
	for (const wrong of ['yo es', 'el casa', 'un mesa']) await say(wrong, `${wrong}!`);
	await write({ about: YOUR_MISTAKES, length: 8 });
	expect(vi.mocked(roundRequest).mock.results.at(-1)?.value).toContain('to come back to in every exercise');
});

it('counts a mistake once, however often they have made it', async () => {
	const long = new Date(Date.now() - 7 * 24 * 60 * 60_000);
	expect(await countMistakes(sam.courseId, long)).toEqual({ all: 0, lately: 0 });
	await say('yo es', 'yo soy');
	await say('Yo es', 'yo soy');
	await say('el casa', 'la casa');
	expect(await countMistakes(sam.courseId, long)).toEqual({ all: 2, lately: 2 });
	expect(await countMistakes(sam.courseId, new Date(Date.now() + 60_000))).toEqual({ all: 2, lately: 0 });
});

it('has nothing of its own for a topic', async () => {
	await say('soy cansado hoy', 'estoy cansado hoy');
	const id = await newRound(sam, { about: 'the time', kind: null, mode: 'choose' });
	const round = await findRound(sam.courseId, id);
	expect(round && (await readRound(round))).toEqual([]);
});

it('says so when nothing came of it', async () => {
	vi.spyOn(console, 'error').mockImplementation(() => {});
	await setModels(sam.userId, 'sonnet', 'no-exercises');
	const round = await write();
	expect(await readRound(round)).toEqual([]);
	expect(lastFailure(roundJob(round.id))).toContain('Try again');
});

it('looks again at an answer', async () => {
	const round = await write({ kind: 'gap' });
	const [first] = await readRound(round);
	if (!first) throw new Error('No exercise');
	const isFirst = and(eq(exercises.roundId, round.id), eq(exercises.number, first.number));
	const resultOf = async () =>
		(await db.select({ result: exercises.result }).from(exercises).where(isFirst))[0]?.result;
	expect(await judgeAnswer(sam, round, first.number)).toBeNull();
	await answerExercise(round, first.number, 'vale');
	expect(await resultOf()).toBe('wrong');
	expect(await judgeAnswer(sam, round, first.number)).toEqual({ isRight: true, why: 'People say both.' });
	expect(await resultOf()).toBe('right');
	// Once is enough.
	expect(await judgeAnswer(sam, round, first.number)).toBeNull();
});

describe('what Claude is told', () => {
	it('has only the kinds that are asked for', () => {
		const prompt = roundPrompt(sam, ['gap', 'gap'], 'choose');
		expect(prompt.match(/"gap": a sentence/g)).toHaveLength(1);
		expect(prompt).not.toContain('"fix"');
		expect(prompt).not.toMatch(/undefined|\[object/);
	});

	it('asks for other words where the order is free, if they are typed', () => {
		const learner = (code: string) => ({ ...sam, learning: { ...sam.learning, code } });
		const says = (code: string, mode: 'choose' | 'type') => roundPrompt(learner(code), ['say'], mode).includes('never another order');
		expect(says('pl', 'type')).toBe(true);
		expect(says('pl', 'choose')).toBe(false);
		expect(says('es', 'type')).toBe(false);
	});

	it('gives every reason in the same language', () => {
		const kinds = kindsFor('C1').map(({ kind }) => kind).filter(isWritten);
		const reasons = (level: Learner['level']) =>
			roundPrompt({ ...sam, level }, kinds, 'type').match(/"why": "[^"]*"/g) ?? [];
		expect(reasons('B1').join()).not.toContain('Polish');
		expect(reasons('A2').join()).not.toContain('Spanish');
	});

	it('has what they know at the beginning, and how far to go', () => {
		const nothing = { mistakes: [], weak: [], words: [], interests: [], had: [] };
		const known = describeKnown([], findUnit('first-words')!, 'es');
		const request = roundRequest({ ...nothing, kinds: ['gap'], known: knownFor(known, sam, 5) });
		expect(request).toMatch(/^\[What they know\..*\n- .*buenos días[^]*At most 3 words in all are new[^]*2 to 6 words/);
	});

	it('leaves out what there is none of', () => {
		const nothing = { mistakes: [], weak: [], words: [], interests: [], had: [] };
		expect(roundRequest({ ...nothing, kinds: ['gap', 'say'] })).toBe(
			'[Write 2 exercises]\n1. gap\n2. say'
		);
	});
});

describe('something to say aloud', () => {
	const contentsOf = async (id: string) =>
		(await db.select().from(exercises).where(eq(exercises.roundId, id))).map(({ content }) => content);
	const begin = (more: Partial<Parameters<typeof beginRound>[1]> = {}) =>
		beginRound(sam, { about: '', kind: null, mode: 'choose', ...more });
	const aloudIn = async (id: string) => (await contentsOf(id)).filter(({ kind }) => kind === 'aloud').length;
	const mixed = { about: '', kind: null, mode: 'choose' } as const;

	it('is a round of its own, for which nobody waits for Claude', async () => {
		expect(await begin({ kind: 'aloud' })).toBeNull();
		listens = true;
		await setModels(sam.userId, 'crash', 'crash');
		const id = await begin({ kind: 'aloud' });
		const [round] = await db.select().from(rounds);
		expect(round).toMatchObject({ id, kind: 'aloud', unit: null });
		const contents = await contentsOf(id ?? '');
		// Without any words there are only pairs.
		expect(contents.length).toBeGreaterThan(3);
		expect(contents.every(({ kind }) => kind === 'aloud')).toBe(true);
		expect(lastFailure(roundJob(id ?? ''))).toBeNull();
	});

	it('is in a mix for those who can talk and want to', async () => {
		await say('Me duele el hombra', 'Me duele el hombro');
		expect(await aloudIn(await newRound(sam, mixed))).toBe(0);
		listens = true;
		const many = await Promise.all(Array.from({ length: 4 }, () => newRound(sam, mixed)));
		for (const id of many) expect(await aloudIn(id)).toBeGreaterThan(0);
		expect(await aloudIn(await newRound(sam, { ...mixed, isQuiet: true }))).toBe(0);
		expect(await aloudIn(await newRound(sam, { ...mixed, about: 'food' }))).toBe(0);
		expect(await aloudIn(await newRound(sam, { ...mixed, kind: 'gap' }))).toBe(0);
		await setPracticeSettings(sam.userId, { unwantedKinds: ['aloud'] });
		expect(await aloudIn(await newRound(sam, mixed))).toBe(0);
	});

	it('is all there is when they want nothing else', async () => {
		listens = true;
		const unwantedKinds = kindsFor('C1').map(({ kind }) => kind);
		await setPracticeSettings(sam.userId, { unwantedKinds });
		const contents = await contentsOf((await begin()) ?? '');
		expect(new Set(contents.map(({ kind }) => kind))).toEqual(new Set(['aloud']));
		// Then there has to be something else.
		const id = await begin({ isQuiet: true });
		expect(await aloudIn(id ?? '')).toBe(0);
		await jobFinished(roundJob(id ?? ''));
	});

	it('is due when a word was off a while ago, somebody listens and they can talk', async () => {
		const due = (quiet?: string) => aloudDue(sam, { get: () => quiet } as unknown as Cookies);
		listens = true;
		const place = { word: 'perro', start: 0, end: 5, from: 0, to: 0 };
		const word = { ...place, verdict: 'off' as const, isMissing: false, sounds: [] };
		await rememberSaid(sam.courseId, 'perro', { kind: 'heard', words: [word] });
		expect(await due()).toBeNull();
		await db.update(hardWords).set({ dueAt: new Date(Date.now() - 1000) });
		expect(await due()).toEqual({ words: 1, action: '/practice?/start', fields: { kind: 'aloud', only: 'due' } });
		const texts = (await contentsOf((await begin({ kind: 'aloud', isOnlyDue: true })) ?? '')).map((one) => one.kind === 'aloud' && one.text);
		expect(texts).toEqual(['perro']);
		expect(await due('1')).toBeNull();
		listens = false;
		expect(await due()).toBeNull();
	});
});
