import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { YOUR_MISTAKES } from '../../begun.ts';
import type { Checked } from '../../exercises/check.ts';
import type { Exercise } from '../../exercises/types.ts';
import { closeDb, db, migrate } from '../db.ts';
import { currentLearner, listOpenMistakes, type Learner } from '../learner.ts';
import { canDos, exercises, mistakes, rounds, users } from '../schema.ts';
import { createUser, setLearningLanguage, setLevel, setNativeLanguage } from '../users.ts';
import {
	addExercises,
	answerExercise,
	createRound,
	dropAloud,
	findDisputed,
	findRound,
	finishRound,
	giveHint,
	hasExercise,
	readRound,
	recentExercises,
	repeatRound,
	settleDispute,
	titleOf,
	unfinishedRound,
	type NewRound,
	type Round
} from './rounds.ts';

const DAY = 24 * 60 * 60_000;
let sam: Learner;

const gap = (right: string, target: Partial<Exercise['target']> = {}): Exercise => ({
	kind: 'gap',
	target: { name: 'ser', ...target },
	why: 'Because it is.',
	before: 'Yo ',
	after: ' de Polonia.',
	meaning: 'I am from Poland.',
	cue: '(ser)',
	options: ['es', right, 'eres'],
	accepted: [right]
});

async function newRound(contents: Exercise[], round: Partial<NewRound> = {}): Promise<Round> {
	const id = await createRound(sam.courseId, { mode: 'type', unit: 'about-me', ...round });
	await addExercises(id, contents);
	const found = await findRound(sam.courseId, id);
	if (!found) throw new Error('no such round');
	return found;
}
const aloud = (text: string): Exercise => ({ kind: 'aloud', target: { name: text }, why: '', text, meaning: '' });
const results = async (round: Round) => (await readRound(round)).map(({ result }) => result);
const isFinished = async ({ id }: Round) => Boolean((await findRound(sam.courseId, id))?.finishedAt);
const progress = () => db.select().from(canDos).where(eq(canDos.courseId, sam.courseId));

beforeAll(migrate);
beforeEach(async () => {
	await db.delete(users);
	const user = await createUser('Sam', 'good-password');
	if (!user) throw new Error('username taken');
	await setLearningLanguage(user.id, 'es');
	await setNativeLanguage(user.id, 'pl');
	await setLevel(user.id, 'es', 'A1');
	const learner = await currentLearner(user.id);
	if (!learner) throw new Error('settings are not filled in');
	sam = learner;
});
afterAll(closeDb);

describe('a round', () => {
	it('gives the answers away only once there is one', async () => {
		const round = await newRound([gap('soy'), gap('soy')]);
		await answerExercise(round, 1, 'Soy');
		const [first, second] = await readRound(round);
		expect(first).toMatchObject({ result: 'right', answer: 'Soy', exercise: { accepted: ['soy'] } });
		expect(JSON.stringify(second)).not.toContain('soy');
		expect(second).toMatchObject({ result: null, hint: null, canHelp: true });
		await giveHint(round, 2);
		expect((await readRound(round))[1]).toMatchObject({ helped: true, hint: 's…' });
	});

	it('keeps what was wrong as it was seen then', async () => {
		const round = await newRound([gap('soy')]);
		const checked = await answerExercise(round, 1, 'es');
		expect((await readRound(round))[0]).toMatchObject({ checked });
		const kept = { result: 'wrong' as const, reason: '', parts: [] };
		await db.update(exercises).set({ checked: kept }).where(eq(exercises.roundId, round.id));
		expect((await readRound(round))[0]).toMatchObject({ checked: kept });
		// From before it was kept.
		await db.update(exercises).set({ checked: null }).where(eq(exercises.roundId, round.id));
		expect((await readRound(round))[0]).toMatchObject({ checked });
	});

	it('does not mind numbers that nobody can have', async () => {
		const round = await newRound([gap('soy')]);
		for (const number of [1.5, NaN, -3, 0, 99_999, Infinity]) {
			expect(await hasExercise(round, number)).toBe(false);
			expect(await answerExercise(round, number, 'soy')).toBeNull();
			expect(await findDisputed(round, number)).toBeNull();
			await giveHint(round, number);
		}
		expect(await hasExercise(round, 1)).toBe(true);
	});

	it('takes one answer to each, and is over with the last one', async () => {
		const round = await newRound([gap('soy'), gap('soy')]);
		const both = await Promise.all([1, 1].map((number) => answerExercise(round, number, 'soy')));
		expect(both.filter(Boolean)).toHaveLength(1);
		expect(await answerExercise(round, 7, 'soy')).toBeNull();
		expect(await isFinished(round)).toBe(false);
		await answerExercise(round, 2, 'soy');
		expect(await isFinished(round)).toBe(true);
	});

	it('brings back once what went wrong', async () => {
		const round = await newRound([gap('soy')]);
		await answerExercise(round, 1, 'es');
		expect(await results(round)).toEqual(['wrong', null]);
		expect(await isFinished(round)).toBe(false);
		// Written in the meantime.
		await addExercises(round.id, [gap('soy')]);
		await answerExercise(round, 2, 'es');
		await answerExercise(round, 3, 'soy');
		expect(await results(round)).toEqual(['wrong', 'wrong', 'right']);
		expect(await isFinished(round)).toBe(true);
	});

	it('belongs to one course', async () => {
		const round = await newRound([gap('soy')]);
		const eve = await createUser('Eve', 'good-password');
		await setLevel(eve!.id, 'es', 'A1');
		await setLearningLanguage(eve!.id, 'es');
		await setNativeLanguage(eve!.id, 'pl');
		const { courseId } = (await currentLearner(eve!.id))!;
		expect(await findRound(courseId, round.id)).toBeNull();
		expect(await findRound(sam.courseId, 'x')).toBeNull();
	});

	it('can be gone on with, until there is a newer one', async () => {
		expect(await unfinishedRound(sam.courseId)).toBeNull();
		const round = await newRound([gap('soy'), gap('soy')]);
		await answerExercise(round, 1, 'soy');
		expect(await unfinishedRound(sam.courseId)).toEqual({
			...{ id: round.id, title: 'About me', done: 1, total: 2 },
			...{ unit: 'about-me', kind: null, usedAt: expect.any(Date) }
		});
		// What comes back at the end is not one more.
		await answerExercise(round, 2, 'es');
		expect(await unfinishedRound(sam.courseId)).toMatchObject({ done: 2, total: 2 });
		const other = await newRound([gap('soy')]);
		await answerExercise(other, 1, 'soy');
		expect(await unfinishedRound(sam.courseId)).toBeNull();
	});

	it('can be done again with what went wrong', async () => {
		const round = await newRound([gap('soy'), gap('eres')]);
		await answerExercise(round, 1, 'soy');
		expect(await repeatRound(round)).toBeNull();
		await answerExercise(round, 2, 'es');
		const again = await findRound(sam.courseId, (await repeatRound(round)) ?? '');
		expect(again).toMatchObject({ unit: 'about-me', mode: 'type' });
		expect(await results(again!)).toEqual([null]);
		await answerExercise(again!, 1, 'es');
		// It comes back there as well.
		expect(await results(again!)).toEqual(['wrong', null]);
		expect((await readRound(again!)).map(({ isAgain }) => isAgain)).toEqual([false, true]);
		expect(await recentExercises(sam.courseId, 10)).toHaveLength(3);
	});

	it('is not made again and again', async () => {
		const round = await newRound([gap('soy', { can: 0 })]);
		await answerExercise(round, 1, 'es');
		const [first, second] = [await repeatRound(round), await repeatRound(round)];
		expect(second).toBe(first);
		const again = (await findRound(sam.courseId, first ?? ''))!;
		await answerExercise(again, 1, 'soy');
		// They have seen the answer a moment ago.
		expect(await progress()).toMatchObject([{ score: 0.5, produced: false }]);
		expect(await repeatRound(round)).not.toBe(first);
	});

	it('is named after what it is about', () => {
		expect(titleOf({ about: 'Food', unit: 'about-me', kind: 'gap' })).toBe('Food');
		expect(titleOf({ about: '', unit: 'about-me', kind: 'gap' })).toBe('About me');
		expect(titleOf({ about: '', unit: null, kind: 'gap' })).toBe('Fill the gap');
		expect(titleOf({ about: '', unit: null, kind: null })).toBe('Practice');
		expect(titleOf({ about: YOUR_MISTAKES, unit: null, kind: null })).toBe('Your mistakes');
	});

	it('is not over while it is empty of answers', async () => {
		const round = await newRound([gap('soy')]);
		await finishRound(round.id);
		expect(await isFinished(round)).toBe(false);
	});
});

describe('what it says about the learner', () => {
	it('tells what they wrote from what they picked, and from what they had help with', async () => {
		await answerExercise(await newRound([gap('soy', { can: 0 })]), 1, 'soy');
		expect(await progress()).toMatchObject([{ unit: 'about-me', can: 0, score: 1, produced: true }]);
		await answerExercise(await newRound([gap('soy', { can: 1 })], { mode: 'choose' }), 1, 'soy');
		const helped = await newRound([gap('soy', { can: 2 })]);
		await giveHint(helped, 1);
		await answerExercise(helped, 1, 'soy');
		const [, picked, withHelp] = (await progress()).toSorted((a, b) => a.can - b.can);
		expect(picked).toMatchObject({ produced: false });
		expect(picked?.score).toBeCloseTo(0.4);
		expect(withHelp).toMatchObject({ score: 0.5, produced: false });
	});

	it('counts today even after something wrong', async () => {
		const round = await newRound([gap('soy', { can: 0 }), gap('soy', { can: 0 })]);
		await answerExercise(round, 1, 'es');
		await answerExercise(round, 2, 'soy');
		expect(await progress()).toMatchObject([{ occasions: 1, produced: true }]);
	});

	it('knows which unit it is from', async () => {
		await answerExercise(await newRound([gap('soy', { can: 0, unit: 'first-words' })]), 1, 'soy');
		await answerExercise(await newRound([gap('soy', { can: 0 })], { unit: null }), 1, 'soy');
		expect((await progress()).map(({ unit }) => unit)).toEqual(['first-words']);
	});

	it('remembers a mistake, but no slip and no empty answer', async () => {
		const round = await newRound([gap('soy'), gap('soy'), { ...gap('Polonia') }]);
		await answerExercise(round, 1, 'es');
		await answerExercise(round, 2, '');
		await answerExercise(round, 3, 'Poloniia');
		expect(await listOpenMistakes(sam.courseId)).toMatchObject([
			{ wrong: 'Yo es de Polonia.', right: 'Yo soy de Polonia.', why: 'Because it is.' }
		]);
	});

	it('closes a mistake after two days of getting it right', async () => {
		const [mistake] = await db
			.insert(mistakes)
			.values({ courseId: sam.courseId, wrong: 'yo es', right: 'yo soy', why: '' })
			.returning();
		const its = { mistakes: [mistake!.id] };
		const open = async () => (await listOpenMistakes(sam.courseId)).length;
		const round = await newRound([1, 2, 3, 4].map(() => gap('soy', its)));
		const daysAgo = (number: number, days: number) =>
			db
				.update(exercises)
				.set({ answeredAt: new Date(Date.now() - days * DAY) })
				.where(and(eq(exercises.roundId, round.id), eq(exercises.number, number)));
		await answerExercise(round, 1, 'soy');
		await answerExercise(round, 2, 'soy');
		expect(await open()).toBe(1);
		await daysAgo(1, 3);
		await giveHint(round, 3);
		await answerExercise(round, 3, 'soy');
		expect(await open()).toBe(1);
		await answerExercise(round, 4, 'soy');
		expect(await open()).toBe(0);
	});
});

describe('an answer that may be right after all', () => {
	it('counts as right when it is', async () => {
		const round = await newRound([gap('soy', { can: 0 })]);
		await answerExercise(round, 1, 'vengo');
		expect((await readRound(round))[0]).toMatchObject({ result: 'wrong', canDispute: true });
		expect(await findDisputed(round, 1)).toMatchObject({ answer: 'vengo' });
		await settleDispute(round, 1, { isRight: true, why: 'Both work.' });
		expect(await readRound(round)).toMatchObject([
			{ result: 'right', exercise: { accepted: ['soy', 'vengo'], verdict: 'Both work.' } }
		]);
		expect(await listOpenMistakes(sam.courseId)).toEqual([]);
		expect((await progress())[0]).toMatchObject({ produced: true, score: 1 });
		expect(await isFinished(round)).toBe(true);
		expect(await findDisputed(round, 1)).toBeNull();
	});

	it('costs nothing to have been right', async () => {
		const its = { can: 0 };
		await answerExercise(await newRound([gap('soy', its)]), 1, 'soy');
		const round = await newRound([gap('soy', its)]);
		await answerExercise(round, 1, 'vengo');
		expect(await progress()).toMatchObject([{ score: 0.5 }]);
		await settleDispute(round, 1, { isRight: true, why: '' });
		expect(await progress()).toMatchObject([{ score: 2 }]);
	});

	it('can be about what was heard', async () => {
		const about = { target: { name: '' }, why: '' };
		const fields = [
			{ label: 'Time', accepted: ['8:30'], line: 0 },
			{ label: 'Place', accepted: ['la plaza'], line: 1 }
		];
		const words = ['Quedamos', 'a', 'las', 'ocho.'];
		const round = await newRound([
			{ kind: 'details', ...about, fields },
			{ kind: 'missing', ...about, line: 0, words, gaps: [0, 3], options: [] }
		]);
		await answerExercise(round, 1, '8:30\nel parque');
		await answerExercise(round, 2, 'Nos vemos\nocho');
		for (const number of [1, 2]) {
			expect((await readRound(round))[number - 1]).toMatchObject({ canDispute: true });
			await settleDispute(round, number, { isRight: true, why: 'Yes.' });
			const { result, checked } = (await readRound(round))[number - 1] as { result: string; checked: Checked };
			expect([result, ...checked.parts.map((part) => part.result)]).toEqual(['right', 'right', 'right']);
		}
	});

	it('stays wrong otherwise, and is not asked about again', async () => {
		const round = await newRound([gap('soy')]);
		await answerExercise(round, 1, 'es');
		await settleDispute(round, 1, { isRight: false, why: 'That is he or she.' });
		const [first, second] = await readRound(round);
		expect(first).toMatchObject({
			result: 'wrong',
			canDispute: false,
			exercise: { verdict: 'That is he or she.' }
		});
		expect(second?.result).toBeNull();
		expect(await findDisputed(round, 1)).toBeNull();
	});
});

it('goes with the course', async () => {
	const round = await newRound([gap('soy')]);
	await db.delete(users);
	expect(await db.select().from(rounds).where(eq(rounds.id, round.id))).toEqual([]);
	await addExercises(round.id, [gap('soy')]);
});

describe('what is said aloud', () => {
	it('is right or wrong like everything else, and says nothing about most of the path', async () => {
		const round = await newRound([aloud('perro'), aloud('calle')]);
		await answerExercise(round, 1, 'fine');
		await answerExercise(round, 2, '0-5');
		const shown = await readRound(round);
		expect(shown.map(({ result }) => result)).toEqual(['right', 'wrong', null]);
		expect(shown[1]).toMatchObject({ canDispute: true });
		expect(shown[2]).toMatchObject({ isAgain: true, asked: { kind: 'aloud', text: 'calle' }, canHelp: false });
		expect(await listOpenMistakes(sam.courseId)).toEqual([]);
		expect(await progress()).toEqual([]);

		await settleDispute(round, 2, { isRight: true, why: '' });
		expect(await results(round)).toEqual(['right', 'right']);
		expect(await isFinished(round)).toBe(true);
	});

	it('shows the sounds where they are the point, which nothing written does', async () => {
		const unit = 'how-it-sounds';
		const round = await newRound([aloud('perro'), gap('soy', { can: 0 }), gap('soy', { can: 1 })], { unit });
		await answerExercise(round, 2, 'soy');
		expect(await progress()).toEqual([]);
		await answerExercise(round, 1, 'fine');
		await answerExercise(round, 3, 'soy');
		expect((await progress()).toSorted((a, b) => a.can - b.can)).toMatchObject([
			{ unit, can: 0, score: 1, produced: true },
			{ unit, can: 1, score: 1, produced: true }
		]);
	});

	it('goes when they cannot talk, and nothing counts as wrong', async () => {
		const round = await newRound([aloud('perro'), gap('soy'), aloud('calle')]);
		await answerExercise(round, 1, 'fine');
		expect(await dropAloud(round)).toBe(true);
		expect(await results(round)).toEqual(['right', null]);
		await answerExercise(round, 2, 'soy');
		expect(await isFinished(round)).toBe(true);

		const last = await newRound([gap('soy'), aloud('calle')]);
		await answerExercise(last, 1, 'soy');
		expect(await isFinished(last)).toBe(false);
		await dropAloud(last);
		expect(await isFinished(last)).toBe(true);

		// Nothing is left of a round that was only that.
		const only = await newRound([aloud('perro')], { kind: 'aloud' });
		expect(await dropAloud(only)).toBe(false);
		expect(await findRound(sam.courseId, only.id)).toBeNull();
	});
});
