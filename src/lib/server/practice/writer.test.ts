import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeDb, db, migrate } from '../db.ts';
import { jobFinished, lastFailure } from '../jobs.ts';
import { currentLearner, listOpenMistakes, type Learner } from '../learner.ts';
import { exercises, messages, mistakes, users } from '../schema.ts';
import { createLesson } from '../teacher/lessons.ts';
import {
	createUser,
	setLearningLanguage,
	setLevel,
	setModels,
	setNativeLanguage,
	setPracticeSettings
} from '../users.ts';
import { roundPrompt, roundRequest } from './prompts.ts';
import { answerExercise, findRound, readRound, roundJob, YOUR_MISTAKES } from './rounds.ts';
import { judgeAnswer, kindsFor, newRound, planKinds, startRound } from './writer.ts';

let sam: Learner;

beforeAll(migrate);
beforeEach(async () => {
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

	it('gives every reason in the same language', () => {
		const kinds = kindsFor('C1').map(({ kind }) => kind);
		const reasons = (level: Learner['level']) =>
			roundPrompt({ ...sam, level }, kinds, 'type').match(/"why": "[^"]*"/g) ?? [];
		expect(reasons('B1').join()).not.toContain('Polish');
		expect(reasons('A2').join()).not.toContain('Spanish');
	});

	it('leaves out what there is none of', () => {
		const nothing = { mistakes: [], weak: [], words: [], interests: [], had: [] };
		expect(roundRequest({ ...nothing, kinds: ['gap', 'say'] })).toBe(
			'[Write 2 exercises]\n1. gap\n2. say'
		);
	});
});
