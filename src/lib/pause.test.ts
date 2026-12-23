import { expect, it } from 'vitest';
import { HINT, Listener, PAUSE, SILENCE } from './pause.ts';

const FRAME = 16;
/** A listener who hears one part after the other: how loud, and for how long. */
function after(...parts: [level: number | ((ms: number) => number), ms: number][]) {
	const listener = new Listener();
	let now = 5000;
	for (const [level, ms] of parts)
		for (let at = 0; at < ms; at += FRAME)
			listener.hear(typeof level === 'number' ? level : level(at), (now += FRAME));
	return listener;
}
const ROOM = 0.25;
/** Syllables, with short gaps between them. */
const speech = (ms: number) => (ms % 350 < 230 ? 0.65 : 0.3);

it('waits for the end of a pause that comes after speech', () => {
	expect(after([ROOM, 1000], [speech, 3000]).pause).toBe(0);
	expect(after([ROOM, 1000], [speech, 3000], [ROOM, HINT - 200]).pause).toBe(0);
	const half = after([ROOM, 1000], [speech, 3000], [ROOM, (PAUSE + HINT) / 2]).pause;
	expect(half).toBeGreaterThan(0.3);
	expect(half).toBeLessThan(0.7);
	expect(after([ROOM, 1000], [speech, 3000], [ROOM, PAUSE + 200]).pause).toBe(1);
	// Also if they begin at once.
	expect(after([speech, 1500], [ROOM, PAUSE + 200]).pause).toBe(1);
	expect(after([speech, 1500], [ROOM, PAUSE + 200]).hasSpoken).toBe(true);
});

it('begins again with every new sound', () => {
	const thinking = after([ROOM, 500], [speech, 1000], [ROOM, 1800], [0.6, 60], [ROOM, 1000]);
	expect(thinking.pause).toBeLessThan(0.4);
	expect(after([ROOM, 500], [speech, 1000], [ROOM, 1800], [0.6, 60], [ROOM, PAUSE + 100]).pause).toBe(1);
});

it.each([
	['a quiet room', [[0.05, SILENCE + 100]]],
	['a room with a fan', [[0, 100], [0.45, SILENCE]]],
	['a click', [[ROOM, 1000], [0.8, 50], [ROOM, SILENCE]]],
	['a microphone that is switched off', [[0, SILENCE + 100]]]
] as [string, [number, number][]][])('takes %s for nobody', (_, parts) => {
	const listener = after(...parts);
	expect(listener.hasSpoken).toBe(false);
	expect(listener.pause).toBe(0);
	expect(listener.isLeft).toBe(true);
});

it('gives them time to begin, and never gives up on somebody who has', () => {
	expect(after([ROOM, SILENCE - 1000]).isLeft).toBe(false);
	expect(after([ROOM, 5000], [speech, 1000], [ROOM, SILENCE]).isLeft).toBe(false);
});

it('hears somebody over a noise', () => {
	const listener = after([0.4, 3000], [(ms) => (ms % 350 < 230 ? 0.75 : 0.42), 2000], [0.4, PAUSE + 100]);
	expect(listener.hasSpoken).toBe(true);
	expect(listener.pause).toBe(1);
});
