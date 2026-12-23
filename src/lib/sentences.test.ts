import { describe, expect, it } from 'vitest';
import { sentencesOf } from './sentences.ts';

/** The sentences without the spaces behind them. Nothing of the text may get lost on the way. */
function of(text: string, language: string) {
	const found = sentencesOf(text, language);
	expect(found.map(({ segment }) => segment).join('')).toBe(text);
	for (const { index, segment } of found) expect(text.startsWith(segment, index)).toBe(true);
	return found.map(({ segment }) => segment.trim());
}

describe('sentences', () => {
	it.each([
		['it', '«Buongiorno, dott. Bianchi!» dice.', 'Il sig. Rossi vede S. Francesco.'],
		['es', 'Los EE. UU. están lejos.', 'La Sra. López no va.'],
		['en', 'Mr. Hayes read J. R. R. Tolkien.', 'It was 4 a.m. and dark.'],
		['de', 'Er hat Zeit, z. B. für Kaffee.', 'Am 3. Mai kommt Dr. Moos.'],
		['fr', 'M. Garnier rit.', 'Il habite av. Foch.'],
		['pl', 'Czeka na nas prof. Nowak.', 'To było 3. Maja, w 1980 r. Pamiętasz?']
	])('do not end where a word is only shortened: %s', (language, ...sentences) => {
		expect(of(sentences.join(' '), language)).toEqual(sentences);
	});

	it.each([
		['it', '«Questo gatto è suo?» chiede.', 'Anna dice di no.'],
		['it', '– Che cosa c’è? – chiede Rossi.', 'Niente.'],
		['fr', '« Encore vous ! » dit la dame.', 'Elle rit.'],
		['fr', '« Oui ! »', 'Elle part.', '« Non ! »', 'Il reste.'],
		['de', '„Kaputt!“ sagt eine Frau.', '„Seit gestern.“', 'Sie lacht.', '»Komm!«', '»Nein.«'],
		['en', '"What?" she asked.', '“Go!”', 'He went.']
	])('take along who says it, and the end of the quotation: %s', (language, ...sentences) => {
		expect(of(sentences.join(' '), language)).toEqual(sentences);
	});

	it('end where others end', () => {
		expect(of('Dimmi chi è. Non lo so. Perché? Ecco.', 'it')).toEqual(['Dimmi chi è.', 'Non lo so.', 'Perché?', 'Ecco.']);
		expect(of('No. I don’t know.', 'en')).toEqual(['No.', 'I don’t know.']);
		expect(of('latte\npane\nuova', 'it')).toEqual(['latte', 'pane', 'uova']);
		expect(of('', 'it')).toEqual([]);
	});

	it('take no longer for a text that is made to be slow', () => {
		const started = performance.now();
		for (const text of ['A. ', '« ', '? a', '.a', '» ! ', '1. ']) {
			const long = text.repeat(200_000);
			expect(sentencesOf(long, 'de').map(({ segment }) => segment).join('')).toBe(long);
		}
		expect(performance.now() - started).toBeLessThan(20_000);
	});
});
