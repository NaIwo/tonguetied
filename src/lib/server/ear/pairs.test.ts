import { expect, it } from 'vitest';
import { SPOKEN_LANGUAGES } from '../../speech.ts';
import { contrastOf, pairsFor, twinOf } from './pairs.ts';

const NATIVES = ['de', 'en', 'es', 'fr', 'it', 'pl'];
const sound = (contrast: string, sure = true) => [{ at: 0, contrast, sure }];

it('has different words in every pair, and something for everybody', () => {
	for (const language of SPOKEN_LANGUAGES)
		for (const native of NATIVES.filter((one) => one !== language))
			for (const { contrast, words } of pairsFor(language, native)) {
				expect(contrast.startsWith(`${language}-`)).toBe(true);
				expect(new Set(words).size).toBe(2);
				expect(words.join('')).toMatch(/^[\p{L}\p{M}]+$/u);
			}
	for (const language of SPOKEN_LANGUAGES)
		for (const native of ['en', 'pl'].filter((one) => one !== language))
			expect([language, pairsFor(language, native).length > 3]).toEqual([language, true]);
	expect(pairsFor('pt', 'en')).toEqual([]);
	// These two are apart in Italian as well.
	expect(pairsFor('es', 'it').some(({ contrast }) => contrast === 'es-rr')).toBe(false);
});

it('knows what a word turns into', () => {
	expect(twinOf('es', 'Perro', sound('es-rr'))).toBe('pero');
	expect(twinOf('es', 'pero', sound('es-rr'))).toBeUndefined();
	expect(twinOf('es', 'perro', sound('es-ny'))).toBeUndefined();
	expect(twinOf('es', 'perro', sound('es-rr', false))).toBeUndefined();
	expect(twinOf('es', 'perro', [])).toBeUndefined();
	// With something else off as well, it did not sound like the other word.
	expect(twinOf('es', 'perro', [...sound('es-rr'), { at: 0, sure: true }])).toBeUndefined();
});

it('knows which two sounds were mixed up', () => {
	expect(contrastOf('en', 'i', 'ɪ', false)).toBe('en-ee-i');
	expect(contrastOf('en', 'g', 'k', true)).toBe('en-final-voice');
	expect(contrastOf('en', 'ɡ', 'k', false)).toBeUndefined();
	expect(contrastOf('en', 'ɪ', 'i', false)).toBeUndefined();
	expect(contrastOf('es', 'i', 'ɪ', false)).toBeUndefined();
	const all = new Set(pairsFor('en', 'pl').map(({ contrast }) => contrast));
	expect(all).toContain('en-ee-i');
	expect(all).toContain('en-final-voice');
});
