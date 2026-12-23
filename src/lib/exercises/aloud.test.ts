import { expect, it } from 'vitest';
import type { HeardWord } from '../pronunciation.ts';
import { answerFrom, offIn, piecesOf } from './aloud.ts';
import { accept, check, mistakeIn, readAnswer } from './check.ts';
import type { Aloud } from './types.ts';

const TEXT = 'El perro cruza la calle.';
const heard = (word: string, more: Partial<HeardWord> = {}): HeardWord => {
	const start = TEXT.indexOf(word);
	const place = { start, end: start + word.length, from: 0, to: 0 };
	return { word, ...place, verdict: 'fine', isMissing: false, sounds: [], ...more };
};
const aloud: Aloud = { kind: 'aloud', target: { name: 'x' }, why: '', text: TEXT, meaning: '' };
const rules = { language: 'es', strictAccents: false };

it('says which words were off, in the order of the text', () => {
	const answer = answerFrom([
		heard('calle', { verdict: 'off' }),
		heard('perro', { isMissing: true }),
		heard('cruza', { verdict: 'unsure' })
	]);
	const sent = new FormData();
	sent.set('answer', answer);
	const off = offIn(TEXT, readAnswer(sent)) ?? [];
	expect(piecesOf(TEXT, off)).toEqual([
		{ text: 'El ', isOff: false },
		{ text: 'perro', isOff: true },
		{ text: ' cruza la ', isOff: false },
		{ text: 'calle', isOff: true },
		{ text: '.', isOff: false }
	]);
	expect(piecesOf(TEXT, [])).toEqual([{ text: TEXT, isOff: false }]);
});

it('does not believe everything a form sends', () => {
	for (const answer of ['', 'yes', '5-3', '0-999', '-1-2', '1.5-2', 'El perro']) expect(offIn(TEXT, answer)).toBeNull();
	expect(offIn(TEXT, '3-8 0-999')).toEqual([{ start: 3, end: 8 }]);
	// The same place twice is there once.
	expect(piecesOf(TEXT, offIn(TEXT, '3-8 3-8') ?? []).filter(({ isOff }) => isOff)).toHaveLength(1);
});

it('is right when nothing was off, a doubt included', () => {
	const said = answerFrom([heard('perro', { verdict: 'unsure' })]);
	expect(check(aloud, said, rules).result).toBe('right');
	const wrong = check(aloud, '3-8', rules);
	expect(wrong.result).toBe('wrong');
	expect(check(aloud, '', rules).result).toBe('wrong');
	// It is no mistake in what they wrote, and they can say that it was right.
	expect(mistakeIn(aloud, '3-8', wrong)).toBeNull();
	expect(accept(aloud, '3-8')).toEqual(aloud);
	expect(accept(aloud, 'x')).toBeNull();
});
