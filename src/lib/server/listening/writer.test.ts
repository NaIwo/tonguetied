import { fileURLToPath } from 'node:url';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeDb, db, migrate } from '../db.ts';
import { followJob, jobFinished, lastFailure } from '../jobs.ts';
import { currentLearner, type Learner } from '../learner.ts';
import { answerExercise, exercisesOf, readRound } from '../practice/rounds.ts';
import { users } from '../schema.ts';
import { createUser, setLearningLanguage, setLevel, setNativeLanguage } from '../users.ts';
import { findWork } from '../works.ts';
import * as prompts from './prompts.ts';
import { deleteClip, fillClip, findClip, lastLength, listClips, openTranscript, roundOf, sameTopic } from './store.ts';
import { askForClip, clipJob, spokenOf, startAgain, unseen } from './writer.ts';

vi.mock('./prompts.ts', { spy: true });

let sam: Learner;
const ANYTHING = { about: '', form: null, unit: null, kind: null };

async function newClip(wish: Partial<Parameters<typeof askForClip>[1]> = {}) {
	const id = await askForClip(sam, { ...ANYTHING, ...wish });
	await jobFinished(clipJob(id));
	const [clip, round] = [await findClip(sam.courseId, id), await roundOf(id)];
	if (!clip) throw new Error('no such clip');
	return { id, clip, round, exercises: round ? await readRound(round) : [] };
}

beforeAll(migrate);
beforeEach(async () => {
	vi.stubEnv('CLAUDE_BIN', fileURLToPath(new URL('../../../test/fake-claude.ts', import.meta.url)));
	await db.delete(users);
	const user = await createUser('Sam', 'good-password');
	if (!user) throw new Error('username taken');
	await setLearningLanguage(user.id, 'es');
	await setNativeLanguage(user.id, 'pl');
	await setLevel(user.id, 'es', 'A2');
	const learner = await currentLearner(user.id);
	if (!learner) throw new Error('settings are not filled in');
	sam = learner;
});
afterEach(() => {
	vi.unstubAllEnvs();
});
afterAll(closeDb);

describe('a recording', () => {
	it('is written with exercises of every kind', async () => {
		await db.update(users).set({ answerMode: 'type' });
		const { clip, round, exercises } = await newClip({ about: 'a table' });
		expect(clip).toMatchObject({ title: 'Una mesa', situation: 'About a table', form: 'conversation' });
		expect(clip.lines).toHaveLength(7);
		expect(round).toMatchObject({ kind: null, about: 'a table', finishedAt: null });
		const kinds = exercises.map((one) => (one.result ? '' : one.asked.kind));
		expect(kinds).toEqual(['question', 'details', 'missing', 'spot', 'dictation', 'reply']);
		expect(await listClips(sam.courseId)).toMatchObject([{ title: 'Una mesa', total: 6, answered: 0 }]);
	});

	it('has two people and easy questions in the first topics, unless they ask for something else', async () => {
		await setLevel(sam.userId, 'es', 'A1');
		sam = (await currentLearner(sam.userId))!;
		const asked = vi.spyOn(prompts, 'clipRequest');
		const { exercises } = await newClip();
		expect(asked.mock.lastCall?.[0]).toMatchObject({ form: 'conversation', known: { isNew: true } });
		expect(asked.mock.results.at(-1)?.value).toMatch(/^\[What they know\./);
		const kinds = exercises.map((one) => (one.result ? '' : one.asked.kind));
		expect(kinds[0]).toBe('question');
		expect(new Set(kinds)).toEqual(new Set(['question', 'missing', 'dictation']));
		await newClip({ form: 'story' });
		expect(asked.mock.lastCall?.[0]).toMatchObject({ form: 'story' });
		asked.mockRestore();
	});

	it('is saved together with its exercises, or not at all', async () => {
		const { id, clip, round } = await newClip();
		if (!round) throw new Error('no round');
		const script = { ...clip, title: 'Otra', questions: [], exercises: [], isTold: true };
		const [content] = await exercisesOf(round.id);
		if (!content) throw new Error('no exercises');
		// There is an exercise with this number already.
		await expect(fillClip(id, script, round, [content])).rejects.toThrow();
		expect((await findClip(sam.courseId, id))?.title).toBe('Una mesa');
	});

	it('comes line by line while it is being written', async () => {
		const id = await askForClip(sam, ANYTHING);
		const events = (await followJob(clipJob(id)).text())
			.trim()
			.split('\n')
			.map((event) => JSON.parse(event));
		const written = events.flatMap(({ progress }) => (progress ? [progress.lines.length] : []));
		expect(written[0]).toBeLessThan(7);
		expect(written.at(-1)).toBe(7);
		expect((await findClip(sam.courseId, id))?.lines).toHaveLength(7);
	});

	it('has no round when they only want to listen, and one kind when they choose one', async () => {
		expect((await newClip({ kind: 'none' })).round).toBeNull();
		const { exercises } = await newClip({ kind: 'dictation' });
		expect(exercises.map((one) => (one.result ? '' : one.asked.kind))).toEqual([
			...['question', 'dictation', 'dictation', 'dictation']
		]);
	});

	it('is looked up only when they say what it should be about', async () => {
		expect((await newClip({ about: 'the news [search]' })).clip.sources).toHaveLength(3);
		// The other one is told about the first, but may not search.
		expect((await newClip()).clip.sources).toEqual([]);
	});

	it('is over at once when there is nothing to ask about it', async () => {
		await db.update(users).set({ helperModel: 'no-exercises' });
		const { round, exercises } = await newClip({ kind: 'question' });
		expect(exercises).toEqual([]);
		expect(round?.finishedAt).toBeInstanceOf(Date);
	});

	it('is not told to the browser unless it has to read it', () => {
		const line = { speaker: 'Ana', voice: 'woman', text: 'A las 9.', spoken: '', meaning: 'x' } as const;
		expect(unseen([line], 'es', false)).toEqual([{ ...line, text: '', spoken: 'A las 9.', meaning: '' }]);
		expect(unseen([line], 'es', true)).toEqual([{ ...line, text: '', spoken: '', meaning: '' }]);
		expect(unseen([line], 'pt', true)[0]?.spoken).toBe('A las 9.');
		// A line that nobody could understand is there to be read first.
		expect(unseen([line], 'es', true, () => true)).toEqual([{ ...line, spoken: '' }]);
		// Which would tell how they feel about it.
		expect(unseen([{ ...line, tone: 'sad' }], 'es', true)[0]).not.toHaveProperty('tone');
	});

	it('can be tried again when nothing came of it', async () => {
		await db.update(users).set({ helperModel: 'nothing' });
		const { id, clip, exercises } = await newClip();
		expect(clip.lines).toEqual([]);
		expect(exercises).toEqual([]);
		expect(lastFailure(clipJob(id))).toBeTruthy();
		await db.update(users).set({ helperModel: 'sonnet' });
		await startAgain(clip, sam.level);
		await jobFinished(clipJob(id));
		expect((await findClip(sam.courseId, id))?.lines).toHaveLength(7);
	});

	it('is as long as they ask for, also the next time and when it is tried again', async () => {
		await db.update(users).set({ helperModel: 'nothing' });
		const { id, clip } = await newClip({ minutes: 4 });
		await db.update(users).set({ helperModel: 'sonnet' });
		expect((await findWork('clip', id))?.size).toBe(4);
		await startAgain(clip, sam.level);
		await jobFinished(clipJob(id));
		expect((await findWork('clip', id))?.size).toBe(4);
		expect((await findWork('clip', (await newClip()).id))?.size).toBe(4);
		expect(await lastLength(sam.courseId)).toBe(4);
	});

	it('is followed by another one about the same', async () => {
		const first = await newClip();
		const second = await newClip({ about: first.clip.title });
		expect(await sameTopic(second.clip)).toMatchObject({ title: 'Una mesa' });
		expect(second.clip.title).toBe('Otra mesa');
	});

	it('is out of reach for others, and goes with its exercises', async () => {
		const { id } = await newClip();
		const elsewhere = '01a2a095-6682-7c83-a056-6ad3ce951955';
		expect(await findClip(elsewhere, id)).toBeNull();
		await deleteClip(elsewhere, id);
		expect(await listClips(sam.courseId)).toHaveLength(1);
		await deleteClip(sam.courseId, id);
		expect(await roundOf(id)).toBeNull();
		expect(await findClip(sam.courseId, 'nonsense')).toBeNull();
	});

	it('has what is left answered with help once it can be read', async () => {
		const { id, round } = await newClip();
		if (!round) throw new Error('no round');
		await answerExercise(round, 1, 'A table');
		await openTranscript(round.id);
		const [first, ...others] = await readRound(round);
		expect(first).toMatchObject({ result: 'right', helped: false });
		expect(others.every(({ helped }) => helped)).toBe(true);
		expect(await roundOf(id)).toMatchObject({ finishedAt: null });
	});

	it('is read out with its numbers in words', () => {
		const line = { speaker: 'Ana', voice: 'woman', text: 'A las 9.', meaning: '' } as const;
		expect(spokenOf({ ...line, spoken: 'A las nueve.' }, 'es').text).toBe('A las nueve.');
		expect(spokenOf({ ...line, spoken: '' }, 'es').text).toBe('A las 9.');
		expect(spokenOf({ ...line, spoken: '', tone: 'sad' }, 'es').tone).toBe('sad');
	});
});
