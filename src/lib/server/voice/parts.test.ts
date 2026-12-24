import { expect, it } from 'vitest';
import { partsOf } from './parts.ts';

it('reads very short sentences one by one, and the others together', () => {
	expect(partsOf('Sí. No. Vale. Gracias.', 'es')).toEqual(['Sí.', 'No.', 'Vale.', 'Gracias.']);
	const long = 'El tren sale a las siete. Llegamos tarde otra vez.';
	expect(partsOf(long, 'es')).toEqual([long]);
	expect(partsOf(`${long} ¿Qué? ${long}`, 'es')).toEqual([long, '¿Qué?', long]);
	expect(partsOf('la manzana', 'es')).toEqual(['la manzana']);
	const parts = partsOf(`${long} `.repeat(12), 'es');
	expect(Math.max(...parts.map((part) => part.length))).toBeLessThanOrEqual(300);
	expect(parts.join(' ')).toBe(`${long} `.repeat(12).trim());
	expect(partsOf('… Hola. !', 'es').join(' ')).toContain('Hola.');
	expect(partsOf('…', 'es')).toEqual([]);
});

it('never stops in the middle of a sentence', () => {
	expect(partsOf('«Buongiorno, dott. Bianchi!» dice.', 'it')).toEqual(['«Buongiorno, dott. Bianchi!» dice.']);
});
