import { expect, it } from 'vitest';
import { SPOKEN_LANGUAGES } from '../../speech.ts';
import { pairsFor, twinOf } from './pairs.ts';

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
	expect(SPOKEN_LANGUAGES.every((language) => pairsFor(language, 'pl').length > 3)).toBe(true);
	expect(pairsFor('pl', 'en')).toEqual([]);
	// These two are apart in Italian as well.
	expect(pairsFor('es', 'it').some(({ contrast }) => contrast === 'es-rr')).toBe(false);
});

it('knows what a word turns into', () => {
	expect(twinOf('es', 'Perro', sound('es-rr'))).toBe('pero');
	expect(twinOf('es', 'pero', sound('es-rr'))).toBeUndefined();
	expect(twinOf('es', 'perro', sound('es-ny'))).toBeUndefined();
	expect(twinOf('es', 'perro', sound('es-rr', false))).toBeUndefined();
	expect(twinOf('es', 'perro', [])).toBeUndefined();
});
