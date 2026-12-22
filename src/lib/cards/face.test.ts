import { expect, it } from 'vitest';
import { highlight, sizeOf } from './face.ts';

const marked = (example: string, term: string) =>
	highlight(example, term)
		.map(({ text, isWord }) => (isWord ? `[${text}]` : text))
		.join('');

it('finds the word in its example', () => {
	expect(marked('Compro manzanas rojas.', 'la manzana')).toBe('Compro [manzanas] rojas.');
	expect(marked('Él está en casa.', 'la casa')).toBe('Él está en [casa].');
	expect(marked('Voy a casa', 'ir')).toBe('Voy a casa');
	expect(marked('毎日パンを食べる。', '食べる')).toBe('毎日パンを[食べる]。');
	expect(marked('¿Qué?', '…')).toBe('¿Qué?');
});

it('sets long text smaller', () => {
	expect(sizeOf({ term: 'casa', meaning: 'dom' })).toBe('');
	expect(sizeOf({ term: 'echar de menos', meaning: 'tęsknić za kimś lub za czymś' })).toBe('tt-long');
	expect(sizeOf({ term: 'a', meaning: 'b'.repeat(61) })).toBe('tt-longer');
});
