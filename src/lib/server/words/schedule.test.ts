import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { Rating } from '../../words.ts';
import { clockIn } from '../day.ts';
import { answers, luckOf, recall, type Schedule } from './schedule.ts';

const NEW: Schedule = {
	state: 'new',
	due: new Date(0),
	interval: 0,
	stability: null,
	difficulty: null,
	step: 0,
	reps: 0,
	lapses: 0,
	lastReview: null
};

/**
 * What the four buttons did in Anki 26.11 with FSRS on, for cards answered over ten years: the new
 * state, the interval in days or, while learning, in seconds, the stability and the difficulty.
 */
type Recorded = { at: number; rating: Rating; options: [string, number, number, number][] };
const recorded: Recorded[][] = JSON.parse(
	readFileSync(new URL('anki-schedule.json', import.meta.url), 'utf8')
);

it('does what Anki does', () => {
	for (const reviews of recorded) {
		let card = NEW;
		for (const { at, rating, options } of reviews) {
			const clock = clockIn('UTC', new Date(at * 1000));
			const shortest = answers(card, clock, 0.9, 0);
			const longest = answers(card, clock, 0.9, 0.99999);
			for (const [index, [state, length, stability, difficulty]] of options.entries()) {
				const button = (index + 1) as Rating;
				const { [button]: mine } = shortest;
				expect(mine.state).toBe(state);
				expect(mine.stability! / stability).toBeCloseTo(1, 2);
				expect(mine.difficulty).toBeCloseTo(difficulty, 1);
				if (state === 'review') {
					// Anki rolls its own dice, but within the same bounds.
					expect(length).toBeGreaterThanOrEqual(mine.interval);
					expect(length).toBeLessThanOrEqual(longest[button].interval);
				} else expect((mine.due.getTime() - at * 1000) / 1000).toBe(length);
			}
			card = shortest[rating];
			const [state, length] = options[rating - 1]!;
			if (state === 'review') card = { ...card, interval: length };
		}
	}
});

it('is due from the start of the day', () => {
	const clock = clockIn('Europe/Warsaw', new Date('2026-05-05T20:00:00Z'));
	const { 4: easy } = answers(NEW, clock, 0.9, null);
	expect(easy).toMatchObject({ state: 'review', interval: 8, reps: 1, lapses: 0 });
	expect(easy.due).toEqual(clock.startOfDay(8));
	expect(answers(NEW, clock, 0.95, null)[4].interval).toBeLessThan(8);
});

it('counts a lapse only when a learned card is forgotten', () => {
	const clock = clockIn('UTC');
	const review: Schedule = {
		...NEW,
		state: 'review',
		interval: 10,
		stability: 10,
		difficulty: 5,
		reps: 3,
		lastReview: clock.startOfDay(-10)
	};
	const { 1: again, 3: good } = answers(review, clock, 0.9, null);
	expect(again).toMatchObject({ state: 'relearning', lapses: 1 });
	expect(good.lapses).toBe(0);
	expect(answers(again, clock, 0.9, null)[1].lapses).toBe(1);
	expect(recall(review, clock)).toBeCloseTo(0.9, 2);
	expect(recall(NEW, clock)).toBeNull();
});

it('spreads the luck evenly', () => {
	const values = Array.from({ length: 1000 }, (_, reps) => luckOf('a-card', reps));
	expect(luckOf('a-card', 3)).toBe(luckOf('a-card', 3));
	const mean = values.reduce((sum, value) => sum + value) / values.length;
	expect(mean).toBeGreaterThan(0.45);
	expect(mean).toBeLessThan(0.55);
});
