import { expect, it } from 'vitest';
import { finish, join, partsOf } from './sound.ts';

const RATE = 1000;
/** Silence, then so many samples of a tone, then silence. */
const say = (length: number, volume: number) =>
	Float32Array.from({ length: length + 1000 }, (_, index) =>
		index < 500 || index >= 500 + length ? 0 : Math.sin(index) * volume
	);
const loudest = (samples: Float32Array | null) => Math.max(...(samples ?? []).map(Math.abs));

it('leaves only a little silence around the speech', () => {
	const sound = finish(say(2000, 0.3), RATE);
	expect(sound).toHaveLength(2000 + 50 + 150);
	expect(sound?.[0]).toBe(0);
});

it('makes everything about as loud', () => {
	const quiet = loudest(finish(say(2000, 0.05), RATE));
	expect(quiet).toBeCloseTo(loudest(finish(say(2000, 0.9), RATE)), 2);
	expect(quiet).toBeCloseTo(0.14, 1);
});

it('never makes it too loud for a file', () => {
	const samples = say(2000, 0.03);
	samples[600] = 0.9;
	expect(loudest(finish(samples, RATE))).toBeCloseTo(0.95);
});

it('says so when nothing was said', () => {
	expect(finish(new Float32Array(2000), RATE)).toBeNull();
	expect(finish(new Float32Array(), RATE)).toBeNull();
});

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

it('puts sounds one after another', () => {
	expect([...join([Float32Array.of(1, 2), Float32Array.of(3)])]).toEqual([1, 2, 3]);
});
