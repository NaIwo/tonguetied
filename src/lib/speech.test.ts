import { describe, expect, it } from 'vitest';
import { addressOf, linesOf, speakable, SPEECH_MAX } from './speech.ts';

describe('speakable', () => {
	it('leaves out what is only for the eye', () => {
		expect(speakable('  **Quiero**\n un   _café_ ☕ ')).toBe('Quiero un café');
		expect(speakable('ferro\u00adcarril')).toBe('ferrocarril');
		expect(speakable('el/la estudiante')).toBe('el, la estudiante');
		expect(speakable('Cafe\u0301')).toBe('Café');
	});

	it('keeps what a sentence sounds like', () => {
		for (const text of ['¿Dónde está?', "J'ai faim !", 'Dov’è?', '3,50 €', 'Straße – links; rechts…'])
			expect(speakable(text)).toBe(text);
	});

	it('is empty when there is nothing to say', () => {
		for (const text of ['', ' … ', '👍', '***', '\0']) expect(speakable(text)).toBe('');
	});
});

describe('linesOf', () => {
	it('keeps a short text together', () => {
		expect(linesOf('Hola. ¿Qué tal?', 'es')).toEqual(['Hola. ¿Qué tal?']);
		expect(linesOf('…', 'es')).toEqual([]);
	});

	it('cuts a long text between sentences', () => {
		const sentence = 'Ayer por la tarde fui al mercado con mi abuela y compramos tomates y queso.';
		const lines = linesOf(Array(9).fill(sentence).join(' '), 'es');
		expect(lines.length).toBeGreaterThan(2);
		expect(lines.join(' ')).toBe(Array(9).fill(sentence).join(' '));
		for (const line of lines) expect(line).toMatch(/^Ayer.*queso\.$/);
	});

	it('cuts a sentence that never ends, without losing any of it', () => {
		const words = Array(600).fill('palabra').join(' ');
		const lines = linesOf(words, 'es');
		expect(lines.join(' ')).toBe(words);
		expect(linesOf('a'.repeat(3000), 'es').join('')).toHaveLength(3000);
		for (const line of [...lines, ...linesOf('a'.repeat(3000), 'es')])
			expect(line.length).toBeLessThanOrEqual(SPEECH_MAX);
	});
});

it('has an address for every line', () => {
	expect(addressOf({ text: '¿Qué & cómo?', language: 'es', voice: 'other-man' })).toBe(
		'/voice/es/other-man?text=%C2%BFQu%C3%A9+%26+c%C3%B3mo%3F'
	);
	expect(addressOf({ text: 'a', language: 'fr' })).toBe('/voice/fr/woman?text=a');
});
