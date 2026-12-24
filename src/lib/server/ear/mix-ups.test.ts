import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeDb, db, migrate } from '../db.ts';
import { jobFinished } from '../jobs.ts';
import { currentLearner, rememberSaid, trustWords, type Learner } from '../learner.ts';
import { answers, usage, users } from '../schema.ts';
import { createUser, setLearningLanguage, setLevel, setModels, setNativeLanguage } from '../users.ts';
import { trackUsage } from '../claude.ts';
import { explained } from './explain.ts';
import { knownMixUps, mixUpsIn, prepareMixUps, worthHearing } from './mix-ups.ts';
import type { HeardWord } from '../../pronunciation.ts';

let listens = true;
vi.mock('./judge.ts', () => ({ canJudge: async () => listens }));

const newLearner = async (name: string) => {
	const user = await createUser(name, 'good-password');
	if (!user) throw new Error('username taken');
	await setNativeLanguage(user.id, 'pl');
	await setLearningLanguage(user.id, 'es');
	await setLevel(user.id, 'es', 'A1');
	return (await currentLearner(user.id)) as Learner;
};
const heard = (word: string, more: Partial<HeardWord> = {}): HeardWord => ({
	...{ word, start: 0, end: word.length, from: 0, to: 0, verdict: 'off', isMissing: false, sounds: [] },
	...more
});

let sam: Learner;
/** What Claude was asked for, each time. */
let asked: string[] = [];
const jobOf = (...texts: string[]) => jobFinished(`mix-ups ${sam.courseId} ${texts.join(' ').toLowerCase()}`);
const prepare = async (...texts: string[]) => {
	await prepareMixUps(sam, texts);
	await Promise.all([jobOf(...texts), jobOf(texts[0]!), jobOf(...texts.slice(1))]);
};
const saidFor = async (...words: string[]) => (await knownMixUps(sam, words)).map((known) => known?.said);

beforeAll(async () => {
	await migrate();
	trackUsage(({ task, prompt }) => void asked.push(`${task}: ${prompt}`));
});
beforeEach(async () => {
	await db.delete(users);
	sam = await newLearner('Sam');
	listens = true;
	asked = [];
});
afterAll(closeDb);

describe('what words are mixed up with', () => {
	it('is asked for once, for many words together, and kept', async () => {
		await prepare('Un perro rojo');
		expect(asked).toEqual(['mix-ups: 1. Un\n2. perro\n3. rojo']);
		expect(await knownMixUps(sam, ['Perro', 'rojo', 'gato'])).toEqual([
			{ said: ['pero'], tip: 'Roll the **r** of **perro**.' },
			{ said: ['roco'], tip: 'Roll the **r** of **rojo**.' },
			undefined
		]);
		await prepare('perro', 'un gato');
		expect(asked.slice(1)).toEqual(['mix-ups: 1. gato']);
		const { said } = await mixUpsIn(sam, 'El perro rojo.');
		expect([said('El'), said('perro')]).toEqual([undefined, ['pero']]);
		// What others have asked stays with them.
		expect(await knownMixUps(await newLearner('Ida'), ['perro'])).toEqual([undefined]);
	});

	it('is asked for the first text alone when there are many', async () => {
		await prepare('perro', 'gato', 'rojo', 'casa');
		expect(asked.toSorted()).toEqual(['mix-ups: 1. gato\n2. rojo\n3. casa', 'mix-ups: 1. perro']);
	});

	it('is asked for each text, also when they begin with the same word', async () => {
		await Promise.all([prepare('un perro'), prepare('un rojo')]);
		expect(await saidFor('perro', 'rojo')).toEqual([['pero'], ['roco']]);
	});

	it('is asked for a few at a time', async () => {
		const words = Array.from({ length: 23 }, (_, index) => `perro${'aeiou'[index % 5]}${'bcdfg'[Math.floor(index / 5)]}`);
		await prepare(...words.slice(0, 1));
		await prepareMixUps(sam, [words[0]!, ...words.slice(1)]);
		await jobOf(...words.slice(1));
		expect(asked.map((one) => one.split('\n').length)).toEqual([1, 10, 10, 2]);
	});

	it('is not asked for again when there was nothing to say', async () => {
		await prepare('perro xyzzy');
		expect(await saidFor('xyzzy')).toEqual([[]]);
		await prepare('xyzzy');
		expect(asked).toHaveLength(1);
	});

	it('is not asked for what nobody hears, or what is too long to ask again', async () => {
		listens = false;
		await prepare('perro');
		listens = true;
		await prepare('y');
		await prepare('Hoy por la noche vamos a ver una película');
		expect(asked).toEqual([]);
	});

	it('leaves everything as it was when Claude does not answer, for a while', async () => {
		const log = vi.spyOn(console, 'error').mockImplementation(() => {});
		await setModels(sam.userId, 'crash', 'crash');
		sam = (await currentLearner(sam.userId)) as Learner;
		await prepare('perro');
		await prepare('perro');
		expect(log).toHaveBeenCalledTimes(1);
		expect(await db.$count(answers, eq(answers.courseId, sam.courseId))).toBe(0);
		expect((await mixUpsIn(sam, 'perro')).said('perro')).toBeUndefined();
		log.mockRestore();
	});
});

it('begins with what this person has said before, unless they said it right', async () => {
	const off = (word: string, like?: string) =>
		rememberSaid(sam.courseId, word, { kind: 'heard', words: [heard(word, like ? { like } : {})] });
	for (const [word, like] of [['perro', 'pero'], ['carro', 'caro'], ['rojo', 'roco'], ['mesa']]) await off(word!, like);
	expect((await mixUpsIn(sam, 'torre')).habits).toEqual([
		{ from: 'j', to: 'c', times: 1 },
		{ from: '··', to: '·', times: 2 }
	]);
	await trustWords(sam.courseId, ['rojo']);
	expect((await mixUpsIn(sam, 'torre')).habits).toHaveLength(1);
});

it('has a tip for a word that went wrong the usual way', async () => {
	await prepare('perro');
	const tipOf = async (more: Partial<HeardWord>) => (await explained(sam, [heard('Perro', more)]))[0]?.tip;
	expect(await tipOf({ like: 'pero' })).toBe('Roll the **r** of **perro**.');
	expect(await tipOf({})).toBe('Roll the **r** of **perro**.');
	expect(await tipOf({ like: 'berro' })).toBeUndefined();
	expect(await tipOf({ sounds: [{ at: 0, expected: 'p', heard: 'b', sure: true }] })).toBeUndefined();
	expect((await explained(sam, [heard('gato')]))[0]).not.toHaveProperty('tip');
});

it('leaves out what nobody could tell apart, and what nobody would say', () => {
	const kept = (language: string, word: string, ...said: string[]) => worthHearing(language, word, said).join(' ');
	expect(kept('it', 'gli', 'li', 'gli', 'cli', 'Gli', 'glì', 'ли', 'ragazzo', 'g li', '/ʎi/', 'cli')).toBe('li cli');
	expect(kept('it', 'notte', 'note', 'nóte', 'notté')).toBe('note');
	expect(kept('es', 'perro', 'pero', 'però', 'pperro')).toBe('pero');
	expect(kept('es', 'español', 'espanol', 'espàñol')).toBe('espanol');
	expect(kept('es', 'acción', 'ación', 'accion')).toBe('ación');
	expect(kept('fr', 'accent', 'acent')).toBe('acent');
	expect(kept('fr', 'dessert', 'désert', 'dessertt')).toBe('désert');
	expect(kept('de', 'schön', 'schon', 'schän', 'Schoen')).toBe('schon schän Schoen');
	expect(kept('pl', 'być', 'bić', 'być')).toBe('bić');
	expect(kept('pl', 'morze', 'może', 'moze')).toBe('moze');
	expect(kept('pl', 'kąt', 'kont', 'kąd', 'kot')).toBe('kot');
	expect(kept('pl', 'dziękuję', 'dziękuje', 'dżękuję')).toBe('dżękuję');
	expect(kept('pl', 'chleb', 'hlep', 'chlew')).toBe('chlew');
	expect(kept('vi', 'má', 'ma', 'mà', 'mẹ')).toBe('ma mà mẹ');
	expect(kept('ko', '딸', '달', '탈', 'dal')).toBe('달 탈');
	expect(kept('ru', 'быть', 'бить', 'bit')).toBe('бить');
	expect(kept('zh', '买', '卖', 'mài', '卖东西了')).toBe('卖 卖东西了');
	expect(kept('ja', '病院', 'びょういん', 'びよういん', 'byoin')).toBe('びょういん びよういん');
	expect(kept('ar', 'قلب', 'كلب', 'kalb')).toBe('كلب');
});
