import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { hintFor } from '../../exercises/ask.ts';
import { accept, check } from '../../exercises/check.ts';
import type { Exercise } from '../../exercises/types.ts';
import { closeDb, db, migrate } from '../db.ts';
import { currentLearner, listOpenMistakes, type Learner } from '../learner.ts';
import { cards, users, words } from '../schema.ts';
import { createUser, setLearningLanguage, setLevel, setNativeLanguage } from '../users.ts';
import { gapFrom, lettersFrom, mistakeFrom, ownExercises } from './own.ts';
import { answerExercise, findRound, readRound } from './rounds.ts';
import { newRound } from './writer.ts';

const LANGUAGES = { learning: 'es', native: 'en' };
const noun = (bare: string, meaning: string, more = {}) => ({
	...{ term: `la ${bare}`, bare, article: 'la', kind: 'noun' as const, meaning },
	...{ example: '', exampleMeaning: '', isInProgress: true, isNew: false, ...more }
});
const table = noun('mesa', 'table', {
	example: 'El libro está en la mesa.',
	exampleMeaning: 'The book is on the table.'
});
const others = [noun('playa', 'beach'), noun('cocina', 'kitchen'), noun('tabla', 'table, board')];

describe('a gap in the sentence of a word', () => {
	const gap = (word = table, mode: 'choose' | 'type' = 'choose', all = others) =>
		gapFrom(word, all, mode, LANGUAGES);

	it('has other words of the same kind to pick from', () => {
		for (let i = 0; i < 20; i++) {
			const exercise = gap();
			expect(exercise).toMatchObject({ before: 'El libro está en la ', after: '.', accepted: ['mesa'] });
			// "tabla" could be meant too.
			expect(exercise?.kind === 'gap' && exercise.options.toSorted()).toEqual(['cocina', 'mesa', 'playa']);
		}
	});

	it('is not made without enough of them', () => {
		expect(gap(table, 'choose', others.slice(1))).toBeNull();
		expect(gap(table, 'choose', others.map((one) => ({ ...one, article: 'el' })))).toBeNull();
		expect(gap(table, 'type', [])).toMatchObject({ cue: 'm…' });
	});

	it('is not made from a sentence that would not do', () => {
		const examples = ['La mesa y otra mesa.', 'Mesa de madera, por favor.', 'En la mesa.', 'Hay unas mesas aquí.'];
		for (const example of examples) expect(gap({ ...table, example }, 'type')).toBeNull();
		expect(gap({ ...table, exampleMeaning: '' }, 'type')).toBeNull();
	});

	it('has no hint that says what is there already', () => {
		const exercise = gap(table, 'type') as Exercise;
		expect(hintFor(exercise, 'type')).toBeNull();
	});
});

it('has the letters of a word put in order', () => {
	const exercise = lettersFrom(noun('playa', 'beach'));
	if (exercise?.kind !== 'build') throw new Error('No exercise');
	expect(exercise.tiles.join('')).not.toBe('playa');
	expect(exercise.tiles.toSorted()).toEqual([...'playa'].toSorted());
	const rules = { language: 'es', strictAccents: false };
	expect(check(exercise, 'playa', rules).result).toBe('right');
	expect(check(exercise, 'p l a y a', rules).result).toBe('right');
	// One letter in the wrong place is no typing mistake here.
	expect(check(exercise, 'palya', rules).result).toBe('wrong');
	expect(accept(exercise, 'palya')).toBeNull();
	expect(lettersFrom(noun('sol', 'sun'))).toBeNull();
	expect(lettersFrom(noun('aaaa', 'x'))).toBeNull();
});

describe('what they got wrong', () => {
	const mistake = { ids: ['1'], wrong: 'Hoy soy cansado.', right: 'Hoy estoy cansado.', why: 'A state.', isFromLesson: true };

	it('comes back if it was one word', () => {
		expect(mistakeFrom(mistake, 'type', 'es')).toMatchObject({
			...{ kind: 'fix', words: ['Hoy', 'soy', 'cansado.'], wrong: 1, accepted: ['estoy'] },
			target: { mistakes: ['1'] }
		});
		const gap = mistakeFrom(mistake, 'choose', 'es');
		expect(gap).toMatchObject({ kind: 'gap', before: 'Hoy ', after: ' cansado.', accepted: ['estoy'] });
		expect(gap?.kind === 'gap' && gap.options.toSorted()).toEqual(['estoy', 'soy']);
	});

	it('is left to Claude otherwise', () => {
		const rights = ['Hoy yo estoy cansado.', 'Ayer estuve cansado.', 'Hoy soy cansado', 'Hoy *estoy* cansado.'];
		for (const right of rights) expect(mistakeFrom({ ...mistake, right }, 'type', 'es')).toBeNull();
		expect(mistakeFrom({ ...mistake, wrong: 'soy', right: 'estoy' }, 'type', 'es')).toBeNull();
		expect(mistakeFrom({ ...mistake, why: '' }, 'type', 'es')).toBeNull();
		expect(mistakeFrom({ ...mistake, isFromLesson: false }, 'type', 'es')).toBeNull();
	});
});

describe('for a round', () => {
	let sam: Learner;
	const TERMS = ['playa', 'cocina', 'iglesia', 'ventana', 'camisa', 'montaña'];

	beforeAll(migrate);
	beforeEach(async () => {
		await db.delete(users);
		const user = await createUser('sam', 'password-1');
		if (!user) throw new Error('No user');
		await setNativeLanguage(user.id, 'en');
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

	const wanted = { mode: 'choose', kinds: ['gap', 'build'], length: 8, recent: [] } as const;
	const ask = (more: Partial<Parameters<typeof ownExercises>[1]> = {}) =>
		ownExercises(sam, { ...wanted, recent: [], ...more });

	async function learn(state: 'new' | 'review', draft = false) {
		const added = await db
			.insert(words)
			.values(
				TERMS.map((term) => ({
					...{ courseId: sam.courseId, term: `la ${term}`, key: term, article: 'la', draft },
					...{ kind: 'noun' as const, meaning: `my${term}` },
					...{ example: `Ana mira la ${term} otra vez.`, exampleMeaning: 'Ana looks at it again.' }
				}))
			)
			.returning({ id: words.id });
		await db.insert(cards).values(
			added.map(({ id }) => ({ wordId: id, direction: 'recognise' as const, state, interval: 3, due: new Date() }))
		);
	}

	it('takes up to three words they are learning', async () => {
		expect(await ask()).toEqual([]);
		await learn('review');
		const own = await ask();
		expect(own.map(({ kind }) => kind).toSorted()).toEqual(['build', 'gap', 'gap']);
		expect(new Set(own.map(({ target }) => target.name)).size).toBe(3);
		expect(await ask({ length: 5 })).toHaveLength(2);
		expect((await ask({ kinds: ['gap'] })).map(({ kind }) => kind)).toEqual(['gap', 'gap', 'gap']);
		expect(await ask({ kinds: ['reply'] })).toEqual([]);
	});

	it('leaves out what they have just had', async () => {
		await learn('review');
		const recent = TERMS.slice(1).flatMap((term) => lettersFrom(noun(term, 'x')) ?? []);
		expect((await ask({ recent })).map(({ target }) => target.name)).toEqual(['playa']);
	});

	it('does not take another word for a mistake in the language', async () => {
		await learn('review');
		const id = await newRound(sam, { about: '', kind: 'gap', mode: 'choose' });
		const round = await findRound(sam.courseId, id);
		if (!round) throw new Error('No round');
		const [first] = await readRound(round);
		await answerExercise(round, first?.number ?? 0, 'casa');
		expect((await readRound(round))[0]?.result).toBe('wrong');
		expect(await listOpenMistakes(sam.courseId)).toEqual([]);
	});

	it('leaves out words they have not seen yet', async () => {
		await learn('new');
		expect(await ask()).toEqual([]);
	});
});
