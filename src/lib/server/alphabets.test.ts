import { expect, it } from 'vitest';
import { inOneAlphabet } from './alphabets.ts';

it('puts a letter that only looks right into the alphabet of its word', () => {
	expect(inOneAlphabet('reszt\u0430')).toBe('reszta');
	expect(inOneAlphabet('{"term":"\u0441ze\u015b\u0107"}')).toBe('{"term":"cze\u015b\u0107"}');
	expect(inOneAlphabet('пр\u0061вда')).toBe('правда');
});

it('leaves alone what is meant that way', () => {
	for (const text of ['reszta', 'правда', 'SMSка', 'USB-кабель', 'кофе means coffee', 'Ça va, señor?', 'αβγ', '寿司'])
		expect(inOneAlphabet(text)).toBe(text);
});
