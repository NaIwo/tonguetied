import { describe, expect, it } from 'vitest';
import type { HardWord } from '../learner.ts';
import { aloudInMix, planAloud } from './aloud.ts';

const word = (term: string, example = '', isInProgress = true) => ({
	...{ term, meaning: `${term}?`, example, exampleMeaning: example && `${example}?` },
	isInProgress
});
const hard = (word: string, more: Partial<HardWord> = {}): HardWord => ({
	...{ word, said: word, sounds: [], like: null, step: 0, isDue: true },
	...more
});
const nothing = { hard: [], words: [], corrected: [], recent: [], language: 'es', native: 'pl' };
const textsOf = (exercises: { text: string }[]) => exercises.map(({ text }) => text);

describe('what there is to say', () => {
	it('begins with what they have trouble with', () => {
		const words = [word('la calle', 'La calle es muy larga.'), word('la cuchara', 'La cuchara está en la mesa.')];
		const plan = planAloud(5, { ...nothing, words, hard: [hard('calle')] });
		expect(plan[0]).toMatchObject({ text: 'la calle', meaning: 'la calle?', target: { name: 'calle' } });
		expect(plan).toHaveLength(5);
		expect(new Set(textsOf(plan)).size).toBe(5);
		expect(plan.every(({ kind, why }) => kind === 'aloud' && !why)).toBe(true);
	});

	it('has only what is due, if that is asked for', () => {
		const material = { ...nothing, words: [word('la calle')], isOnlyDue: true };
		const both = [hard('perro'), hard('zapato', { isDue: false })];
		expect(textsOf(planAloud(8, { ...material, hard: both }))).toEqual(['perro']);
		// They have said all of it since the page was loaded.
		expect(textsOf(planAloud(8, { ...material, hard: [] }))).toContain('la calle');
	});

	it('puts a word into its sentence once it works alone, unless that is long', () => {
		const said = 'Der Hund schläft.';
		const material = { ...nothing, language: 'de' };
		const textOf = (more: Partial<HardWord>) =>
			planAloud(4, { ...material, hard: [hard('hund', { said, ...more })] })[0]?.text;
		expect(textOf({ step: 0 })).toBe('Hund');
		expect(textOf({ step: 1 })).toBe(said);
		expect(textOf({ step: 1, said: `${said} `.repeat(8) })).toBe('Hund');
	});

	it('has pairs of the sounds that they mix up', () => {
		const sounds = [{ at: 2, contrast: 'es-rr', sure: true }];
		const plan = planAloud(4, { ...nothing, hard: [hard('barrio', { sounds })] });
		const pair = plan.find(({ isPair }) => isPair);
		expect(pair?.text).toMatch(/rr.*, /);
		// Alone in a small mix, what is due goes first.
		expect(textsOf(planAloud(1, { ...nothing, hard: [hard('barrio', { sounds })] }))).toEqual(['barrio']);
	});

	it('leaves out what nobody would say', () => {
		const words = [word('hablar (con)', 'Yo ___ mucho hoy.'), word('el/la artista', '**No** lo sé bien.')];
		const plan = planAloud(8, { ...nothing, native: 'xx', words, corrected: ['Tengo que irme ya.'] });
		expect(textsOf(plan)).toEqual(['Tengo que irme ya.']);
	});

	it('says each verb of a Polish pair by itself', () => {
		const material = { ...nothing, language: 'pl', native: 'xx', words: [word('brać / wziąć')] };
		expect(textsOf(planAloud(4, material)).toSorted()).toEqual(['brać', 'wziąć']);
	});

	it('takes something new first, and something they have had rather than nothing', () => {
		const words = [word('la mesa'), word('la silla')];
		const material = { ...nothing, native: 'xx', words };
		const recent = planAloud(8, material).filter(({ text }) => text === 'la mesa');
		expect(textsOf(planAloud(1, { ...material, recent }))).toEqual(['la silla']);
		expect(textsOf(planAloud(2, { ...material, recent }))).toEqual(['la silla', 'la mesa']);
		expect(planAloud(8, { ...nothing, native: 'xx' })).toEqual([]);
	});

	it('is a small part of a mix', () => {
		expect([5, 8, 12].map(aloudInMix)).toEqual([1, 2, 2]);
	});
});
