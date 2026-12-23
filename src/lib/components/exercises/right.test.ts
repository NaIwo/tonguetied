import { expect, it } from 'vitest';
import type { Exercise } from '#lib/exercises/types.ts';
import { rightAnswer } from './right.ts';

const said = (exercise: object) =>
	rightAnswer({ target: { name: '' }, why: '', ...exercise } as unknown as Exercise);

it('says a whole sentence', () => {
	const gap = { kind: 'gap', before: 'Es ', after: '.', accepted: ['una mesa', 'otra'] };
	expect(said(gap)).toBe('Es una mesa.');
	const fix = { kind: 'fix', words: ['Quiero', 'que', 'viene.'], wrong: 2, accepted: ['venga'] };
	expect(said(fix)).toBe('Quiero que venga.');
	const sentences = [{ text: 'Voy ___ ti.', word: 1 }, { text: 'Ven ___ aquí.', word: 0 }];
	const pair = { kind: 'pair', words: ['por', 'para'], sentences };
	expect(said(pair)).toBe('Voy para ti. Ven por aquí.');
	const spot = { kind: 'spot', words: ['Hace', 'frío,', 'Ana'], changed: [1], said: ['calor'] };
	expect(said(spot)).toBe('Hace calor, Ana');
});

it('says what should have been picked or noted down', () => {
	const options = [{ text: 'No', wrong: 'Because.' }, { text: 'Sí', wrong: '' }];
	expect(said({ kind: 'reply', options })).toBe('Sí');
	const fields = [{ accepted: ['9', 'nueve'] }, { accepted: ['4'] }];
	expect(said({ kind: 'details', fields })).toBe('9, 4');
});
