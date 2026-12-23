// What stays of how somebody said something: words in `learner.ts`, and tips.
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import type { HeardWord, Judgement } from '../../pronunciation.ts';
import { closeDb, db, migrate } from '../db.ts';
import {
	countDueWords,
	currentLearner,
	findHardWord,
	listHardWords,
	rememberSaid,
	trustWords,
	type Learner
} from '../learner.ts';
import { hardWords, users } from '../schema.ts';
import { createUser, setLearningLanguage, setLevel, setNativeLanguage } from '../users.ts';
import { explained } from './explain.ts';
import { tipFor } from './tips.ts';

let sam: Learner;

const newLearner = async (name: string) => {
	const user = await createUser(name, 'good-password');
	if (!user) throw new Error('username taken');
	await setNativeLanguage(user.id, 'pl');
	await setLearningLanguage(user.id, 'es');
	await setLevel(user.id, 'es', 'A1');
	const learner = await currentLearner(user.id);
	if (!learner) throw new Error('no learner');
	return learner;
};
const heard = (word: string, verdict: HeardWord['verdict'] = 'fine', more: Partial<HeardWord> = {}): HeardWord => ({
	...{ word, start: 0, end: word.length, from: 0, to: 0, verdict, isMissing: false, sounds: [] },
	...more
});
const said = (...words: HeardWord[]): Judgement => ({ kind: 'heard', words });
const remember = (...words: HeardWord[]) =>
	rememberSaid(sam.courseId, words.map(({ word }) => word).join(' '), said(...words));
const makeDue = () => db.update(hardWords).set({ dueAt: new Date(Date.now() - 1000) });
const wordsNow = async () => (await listHardWords(sam.courseId)).map(({ word }) => word);

beforeAll(migrate);
beforeEach(async () => {
	await db.delete(users);
	sam = await newLearner('Sam');
});
afterAll(closeDb);

it('keeps only what was surely off', async () => {
	const rr = { at: 2, expected: 'r', heard: 'ɾ', sure: true };
	const doubt = { at: 0, expected: 'p', heard: 'b', sure: false };
	await remember(
		heard('Perro', 'off', { sounds: [rr, doubt] }),
		heard('gato', 'unsure', { sounds: [doubt] }),
		heard('casa'),
		heard('mesa', 'off', { isMissing: true })
	);
	expect(await listHardWords(sam.courseId)).toEqual([
		{ word: 'perro', said: 'Perro gato casa mesa', sounds: [rr], like: null, step: 0, isDue: false }
	]);
	expect(await countDueWords(sam.courseId)).toBe(0);
	expect(await rememberSaid(sam.courseId, 'x', { kind: 'unheard', why: 'down' })).toEqual({
		...{ kind: 'unheard', why: 'down' }
	});
});

it('brings a word back after longer and longer, until it stays right', async () => {
	await remember(heard('perro', 'off'));
	// At once it says little, and a doubt or a word they left out says nothing.
	await remember(heard('perro'));
	expect(await findHardWord(sam.courseId, 'PERRO')).toMatchObject({ step: 0, isDue: false });
	await makeDue();
	expect(await countDueWords(sam.courseId)).toBe(1);
	await remember(heard('perro', 'unsure'));
	await remember(heard('perro', 'off', { isMissing: true }));
	expect(await findHardWord(sam.courseId, 'perro')).toMatchObject({ step: 0, isDue: true });
	for (const step of [1, 2]) {
		await remember(heard('perro'));
		expect(await findHardWord(sam.courseId, 'perro')).toMatchObject({ step, isDue: false });
		await makeDue();
	}
	await remember(heard('perro', 'off'));
	expect(await findHardWord(sam.courseId, 'perro')).toMatchObject({ step: 0, isDue: false });
	for (let times = 0; times < 3; times++) {
		await makeDue();
		await remember(heard('perro'));
	}
	expect(await wordsNow()).toEqual([]);
});

it('says once what is off when a word is there twice', async () => {
	await remember(heard('perro'), heard('perro', 'off'));
	const [row] = await db.select().from(hardWords);
	expect(row).toMatchObject({ word: 'perro', times: 1 });
	await remember(heard('perro', 'off'), heard('perro', 'off'));
	expect((await db.select().from(hardWords))[0]?.times).toBe(2);
});

it('takes their word for it, for them alone', async () => {
	await remember(heard('perro', 'off'), heard('calle', 'off'));
	await trustWords(sam.courseId, ['Perro', 'nothing like that']);
	await trustWords(sam.courseId, []);
	expect(await wordsNow()).toEqual(['calle']);
	const again = await remember(heard('perro', 'off', { sounds: [{ at: 0, sure: true }] }), heard('calle', 'off'));
	expect(again).toMatchObject({ words: [{ verdict: 'fine', sounds: [] }, { verdict: 'off' }] });
	expect(await wordsNow()).toEqual(['calle']);
	const ida = await newLearner('Ida');
	const hers = await rememberSaid(ida.courseId, 'perro', said(heard('perro', 'off')));
	expect(hers).toMatchObject({ words: [{ verdict: 'off' }] });
	expect(await findHardWord(sam.courseId, 'perro')).toBeNull();
});

it('explains a word once in a course', async () => {
	const sounds = [{ at: 2, expected: 'r', heard: 'ɾ', sure: true }];
	const tip = await tipFor(sam, { word: 'perro', sounds });
	expect(tip).toContain('perro');
	expect(await tipFor(sam, { word: 'perro', sounds })).toBe(tip);
	// It names the word, and what to do can depend on where the sound is in it.
	expect(await tipFor(sam, { word: 'carro', sounds })).toContain('carro');
	expect(await tipFor(sam, { word: 'carro', sounds: [] })).toContain('carro');
	// What others have asked stays with them.
	expect(await tipFor(await newLearner('Ida'), { word: 'carro', sounds })).toContain('carro');
	await expect(tipFor({ ...sam, helperModel: 'crash' }, { word: 'mesa', sounds: [] })).rejects.toThrow();
});

it('says what was off in letters and words they know, with a tip that is there already', async () => {
	const s = { at: 0, expected: 'θ', heard: 's', sure: true, letters: { start: 0, end: 2 } };
	const words = [heard('Three', 'off', { sounds: [s] }), heard('one', 'unsure', { sounds: [{ ...s, sure: false }] })];
	await setLearningLanguage(sam.userId, 'en');
	await setLevel(sam.userId, 'en', 'A2');
	const learner = (await currentLearner(sam.userId)) as Learner;
	const near = { letters: 's', word: 'sun' };
	expect(await explained(learner, words)).toEqual([{ ...words[0], sounds: [{ ...s, near }] }, words[1]]);
	await rememberSaid(learner.courseId, 'Three one', said(...words));
	const kept = await findHardWord(learner.courseId, 'three');
	const tip = await tipFor(learner, kept!);
	expect(tip).toBeTruthy();
	expect(await explained(learner, words)).toMatchObject([{ tip }, {}]);
	// About another sound, it would be wrong.
	const [other] = await explained(learner, [heard('three', 'off', { sounds: [{ ...s, heard: 't' }] })]);
	expect(other).not.toHaveProperty('tip');
	const twin = await explained(learner, [heard('three', 'off', { sounds: [{ ...s, heard: 't', contrast: 'en-th-t' }] })]);
	expect(twin).toMatchObject([{ like: 'tree' }]);
});
