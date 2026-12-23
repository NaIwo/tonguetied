import { describe, expect, it } from 'vitest';
import type { HeardWord } from '../../pronunciation.ts';
import { rivalsOf } from './rivals.ts';

const heard = (text: string, unsure: string[] = []) =>
	[...text.matchAll(/\S+/g)].map(
		({ 0: word, index }): HeardWord => ({
			...{ word, start: index, end: index + word.length, from: 0, to: 300, isMissing: false, sounds: [] },
			verdict: unsure.includes(word) ? 'unsure' : 'fine'
		})
	);
const texts = (language: string, text: string, unsure?: string[]) =>
	rivalsOf(language, text, heard(text, unsure)).map((one) => one.text);

describe('rivalsOf', () => {
	it('has what a word turns into when its sounds are mixed up', () => {
		expect(texts('it', 'gli')).toEqual(['li', 'cli']);
		expect(texts('it', 'famiglia')).toEqual(['famiclia', 'familia']);
		expect(texts('it', 'notte')).toEqual(['note']);
		expect(texts('es', 'Caro')).toEqual(['Carro']);
		expect(texts('de', 'schön')).toContain('schon');
		expect(texts('en', 'three')).toContain('tree');
	});
	it('puts it into the text, where the word is', () => {
		expect(texts('it', 'Ecco gli amici.', ['gli'])[0]).toBe('Ecco li amici.');
	});
	it('begins with what was in doubt', () => {
		expect(rivalsOf('it', 'Buona notte', heard('Buona notte', ['notte']))[0]).toMatchObject({ index: 1, word: 'note' });
	});
	it('asks about nothing that is known already, or that says too little', () => {
		expect(rivalsOf('it', 'gli', [{ ...heard('gli')[0]!, verdict: 'off' }])).toEqual([]);
		expect(texts('it', 'La notte passa e gli amici vanno a casa')).toEqual([]);
		expect(texts('en', 'I')).toEqual([]);
	});
});
