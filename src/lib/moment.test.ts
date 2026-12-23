import { describe, expect, it } from 'vitest';
import { levelOf, MOMENT, momentOf } from './moment.ts';

describe.each([16_000, 44_100, 48_000])('at %i samples a second', (rate) => {
	const length = Math.round(rate * MOMENT);
	const make = (wave: (seconds: number, at: number) => number) =>
		momentOf(Float32Array.from({ length }, (_, at) => wave(at / rate, at)), rate);
	/** The same noise every time. */
	const noise = (at: number) => (((at + 7) ** 3 * 16_807) % 2_147_483_647) / 1_073_741_823 - 1;
	/** What a throat does: a wave with a sharp edge, and so with many others above it. */
	const throat = (pitch: number) => (seconds: number) => 0.2 * (((seconds * pitch) % 1) * 2 - 1);

	it.each([80, 120, 220, 350])('knows a voice of %i hertz', (pitch) => {
		expect(make(throat(pitch)).hasVoice).toBe(true);
		// Also from far away in a room with some noise.
		expect(make((seconds, at) => throat(pitch)(seconds) * 0.2 + 0.008 * noise(at)).hasVoice).toBe(true);
	});

	it('does not take for one what only hisses, hums or is a little off centre', () => {
		expect(make((_, at) => 0.3 * noise(at)).hasVoice).toBe(false);
		expect(make((seconds) => 0.2 * Math.sin(2 * Math.PI * 50 * seconds)).hasVoice).toBe(false);
		expect(make(() => 0.01).hasVoice).toBe(false);
		expect(make(() => 0)).toEqual({ level: 0, hasVoice: false });
	});
});

it('shows how loud it is', () => {
	expect(levelOf(new Float32Array(100))).toBe(0);
	expect(levelOf(new Float32Array())).toBe(0);
	expect(levelOf(new Float32Array(100).fill(1))).toBe(1);
	const quiet = levelOf(new Float32Array(100).fill(0.01));
	expect(quiet).toBeGreaterThan(0.2);
	expect(levelOf(new Float32Array(100).fill(0.1))).toBeGreaterThan(quiet);
});
