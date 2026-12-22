// When to ask a card again. The memory model is FSRS-6, the one in Anki, from ts-fsrs. The steps,
// the order of the intervals and the fuzz around it follow Anki 26 with its default settings.
import { FSRS6_DEFAULT_WEIGHTS, FSRS6Model } from 'ts-fsrs/models/fsrs-6';
import type { Rating } from '../../words.ts';
import type { Clock } from '../day.ts';
import type { cards } from '../schema.ts';

export type Schedule = Pick<
	typeof cards.$inferSelect,
	| 'state'
	| 'due'
	| 'interval'
	| 'stability'
	| 'difficulty'
	| 'step'
	| 'reps'
	| 'lapses'
	| 'lastReview'
>;

const MINUTE = 60_000;
/** In minutes. */
const LEARNING = [1, 10];
const RELEARNING = [10];
const MAX_INTERVAL = 36_500;

const { algorithm } = FSRS6Model.create({
	config: {
		weights: [...FSRS6_DEFAULT_WEIGHTS],
		enableShortTerm: true,
		numRelearningSteps: RELEARNING.length
	}
});
const DECAY = -(FSRS6_DEFAULT_WEIGHTS[20] ?? 0);
const FACTOR = 0.9 ** (1 / DECAY) - 1;

/** The days after which the chance to remember falls to `retention`. */
const idealInterval = (stability: number, retention: number) =>
	Math.min((stability / FACTOR) * (retention ** (1 / DECAY) - 1), MAX_INTERVAL);

/** How likely it is that the learner still knows the card, from 0 to 1. */
export const recall = (card: Schedule, { daysSince }: Clock) =>
	card.stability && card.lastReview
		? algorithm.forgetting_curve(Math.max(0, daysSince(card.lastReview)), card.stability)
		: null;

/** Longer intervals vary by a few days, so that words learned together do not stay together. */
function fuzzRange(interval: number, minimum: number) {
	const ideal = Math.min(Math.max(interval, minimum), MAX_INTERVAL);
	let delta = 0;
	if (ideal >= 2.5) {
		delta = 1;
		for (const [start, end, factor] of [
			[2.5, 7, 0.15],
			[7, 20, 0.1],
			[20, Infinity, 0.05]
		] as const)
			delta += factor * Math.max(0, Math.min(ideal, end) - start);
	}
	const bound = (days: number) => Math.min(Math.max(Math.round(days), minimum), MAX_INTERVAL);
	const lower = bound(ideal - delta);
	const upper = bound(ideal + delta);
	return [lower, upper === lower && upper > 2 && upper < MAX_INTERVAL ? upper + 1 : upper] as const;
}

/** `luck` is from 0 to 1, or null for no fuzz. */
function fuzz(interval: number, minimum: number, luck: number | null) {
	if (luck === null) return Math.min(Math.max(Math.round(interval), minimum), MAX_INTERVAL);
	const [lower, upper] = fuzzRange(interval, minimum);
	return Math.floor(lower + luck * (1 + upper - lower));
}

/** An interval may only get shorter than the last one if the memory really is worse. */
function shortest(interval: number, last: number) {
	if (Math.round(interval) > last) return last + 1;
	return last <= fuzzRange(interval, 1)[1] ? last : 0;
}

/** The same number for the same review, so that a button does what it says. */
export function luckOf(cardId: string, reps: number) {
	let hash = 2166136261;
	for (const character of `${cardId}:${reps}`)
		hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
	// FNV alone leaves the last characters in the low bits.
	hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
	hash = Math.imul(hash ^ (hash >>> 13), 3266489909);
	return ((hash ^ (hash >>> 16)) >>> 0) / 2 ** 32;
}

type PastReview = { at: Date; rating: Rating; state: Schedule['state'] };

/**
 * The memory of a card that Anki scheduled with its older algorithm: from its reviews if all of them
 * are there, and otherwise from its interval and ease. Anki does the same when FSRS is turned on.
 */
export function memoryOf(
	{ interval, ease }: { interval: number; ease: number | null },
	past: PastReview[],
	{ daysSince }: Clock
) {
	// The latest time it was learned from the beginning.
	const start = past.findLastIndex(({ state }) => state === 'new');
	if (start >= 0) {
		let memory: { stability: number; difficulty: number } | null = null;
		let last = 0;
		for (const { at, rating } of past.slice(start)) {
			const day = -daysSince(at);
			memory = algorithm.next_state(memory, memory ? Math.max(0, day - last) : 0, rating);
			last = day;
		}
		if (memory) return { stability: memory.stability, difficulty: memory.difficulty };
	}
	const stability = Math.max(interval, 0.1);
	const [w8, w9, w10] = FSRS6_DEFAULT_WEIGHTS.slice(8, 11) as [number, number, number];
	const growth = Math.exp(w8) * stability ** -w9 * (Math.exp(0.1 * w10) - 1);
	const difficulty = 11 - ((ease ?? 2.5) - 1) / growth;
	return { stability, difficulty: Math.min(Math.max(difficulty, 1), 10) };
}

/** What the card becomes after each of the four answers. */
export function answers(
	card: Schedule,
	clock: Clock,
	retention: number,
	luck: number | null
): Record<Rating, Schedule> {
	const { now, startOfDay, daysSince } = clock;
	const memory =
		card.state !== 'new' && card.stability && card.difficulty
			? { stability: card.stability, difficulty: card.difficulty }
			: null;
	const elapsed = card.lastReview ? Math.max(0, daysSince(card.lastReview)) : 0;
	const after = (rating: Rating) => {
		const next = algorithm.next_state(memory, elapsed, rating);
		return { ...next, reps: card.reps + 1, lapses: card.lapses, lastReview: now };
	};
	const ideal = (rating: Rating) => idealInterval(after(rating).stability, retention);

	const later = (rating: Rating, minutes: number, step: number, state: Schedule['state']) => ({
		...after(rating),
		state,
		step,
		interval: 0,
		due: new Date(now.getTime() + minutes * MINUTE)
	});
	const inDays = (rating: Rating, interval: number) => ({
		...after(rating),
		state: 'review' as const,
		step: 0,
		interval,
		due: startOfDay(interval)
	});

	if (card.state === 'review') {
		const days = (rating: Rating, minimum: number) =>
			fuzz(ideal(rating), Math.max(shortest(ideal(rating), card.interval), minimum), luck);
		const hard = days(2, 1);
		const good = days(3, hard + 1);
		const [step = 0] = RELEARNING;
		return {
			1: { ...later(1, step, 0, 'relearning'), lapses: card.lapses + 1 },
			2: inDays(2, hard),
			3: inDays(3, good),
			4: inDays(4, days(4, good + 1))
		};
	}

	const state = card.state === 'relearning' ? 'relearning' : 'learning';
	const steps = state === 'relearning' ? RELEARNING : LEARNING;
	const step = Math.min(card.step, steps.length - 1);
	const [first = 1, second] = steps;
	const current = steps[step] ?? first;
	const next = steps[step + 1];
	const good = fuzz(Math.max(1, Math.round(ideal(3))), 1, luck);
	// Anki compares "easy" with a "good" that was not rounded first.
	const afterGood = fuzz(ideal(3), 1, luck) + 1;
	return {
		1: later(1, first, 0, state),
		// On the first step in the middle between "again" and "good".
		2: later(2, step ? current : second ? (first + second) / 2 : first * 1.5, step, state),
		3: next ? later(3, next, step + 1, state) : inDays(3, good),
		4: inDays(4, fuzz(Math.max(1, Math.round(ideal(4))), afterGood, luck))
	};
}
