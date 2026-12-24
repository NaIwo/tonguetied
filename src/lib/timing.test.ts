import { describe, expect, it } from 'vitest';
import { loudnessOf, timesOf, wordAt, wordsIn } from './timing.ts';

const RATE = 8000;
/** A voice that says each word as a hum for so long, in seconds, or is quiet for so long. */
function say(...parts: (number | { quiet: number })[]) {
	const samples = parts.flatMap((part) => {
		const [length, volume] = typeof part === 'number' ? [part, 0.3] : [part.quiet, 0.001];
		return Array.from({ length: Math.round(length * RATE) }, (_, index) => Math.sin(index) * volume);
	});
	return loudnessOf(Float32Array.from(samples), RATE);
}

const LINE = 'Buongiorno, dott. Bianchi! Come sta?';

describe('the times of words', () => {
	it('begin with the voice, and go on after a pause at what somebody pauses for', () => {
		const heard = say({ quiet: 0.3 }, 0.7, { quiet: 0.2 }, 1.1, { quiet: 0.5 }, 0.5, { quiet: 0.2 });
		const [buongiorno, dott, bianchi, come, sta] = timesOf(LINE, 'it', heard);
		expect(buongiorno).toBeCloseTo(0.3, 1);
		expect(dott).toBeCloseTo(1.2, 1);
		expect(bianchi).toBeGreaterThan(1.4);
		expect(bianchi).toBeLessThan(1.9);
		expect(come).toBeCloseTo(2.8, 1);
		expect(sta).toBeGreaterThan(2.9);
	});

	it('do not take every silence for the end of a sentence', () => {
		// Somebody hesitates inside of the first one.
		const heard = say(0.5, { quiet: 0.12 }, 0.6, { quiet: 0.6 }, 1);
		const times = timesOf('Anna dorme ancora. Marco invece lavora.', 'it', heard);
		expect(times[3]).toBeCloseTo(1.82, 1);
	});

	it('give a number the time it takes to say it', () => {
		const [, in_, , quando] = timesOf('Nasce in 1998 quando piove', 'it', say(3));
		expect((quando ?? 0) - (in_ ?? 0)).toBeGreaterThan(1);
	});

	it('are never out of order, whatever the sound is like', () => {
		for (const heard of [say({ quiet: 2 }), say(0.05), say(), say(0.3, { quiet: 1 }, 0.1, { quiet: 1 }, 2)]) {
			const times = timesOf(LINE, 'it', heard);
			expect(times).toHaveLength(5);
			expect(times.every(Number.isFinite)).toBe(true);
			expect(times.toSorted((a, b) => a - b)).toEqual(times);
		}
	});

	it('take no time to find for the longest line there is', () => {
		const text = 'Sì, no. '.repeat(75);
		const heard = say(...Array.from({ length: 150 }, () => [0.15, { quiet: 0.1 }]).flat());
		const started = performance.now();
		expect(timesOf(text, 'it', heard)).toHaveLength(150);
		expect(performance.now() - started).toBeLessThan(3000);
	});
});

describe('the word that is said', () => {
	const at = (text: string, place: { from: number; to: number } | null) => place && text.slice(place.from, place.to);

	it('is found by the time, with the marks around it', () => {
		const find = wordAt(LINE, 'it', { starts: [0.1, 0.9, 1.2, 2, 2.4] });
		expect([0, 0.1, 1, 1.3, 9].map((time) => at(LINE, find(time)))).toEqual([
			...[null, 'Buongiorno,', 'dott.', 'Bianchi!', 'sta?']
		]);
	});

	it('is where the browser says it is', () => {
		expect(at(LINE, wordAt(LINE, 'it', { at: 12 })(0))).toBe('dott.');
	});

	it('is about right when something was said in another way than it is written', () => {
		const text = 'Il gatto/la gatta dorme 😺 qui.';
		const find = wordAt(text, 'it', { starts: [0, 1, 2, 3, 4, 5] });
		expect(at(text, find(0.5))).toBe('Il');
		expect(at(text, find(5.5))).toBe('qui.');
	});

	it('is none of the marks between words', () => {
		const text = '– Niente – risponde.';
		expect(wordsIn(text).map((place) => at(text, place))).toEqual(['Niente', 'risponde.']);
	});
});
