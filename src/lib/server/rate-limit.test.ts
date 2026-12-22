import { expect, it } from 'vitest';
import { RateLimiter } from './rate-limit.ts';

it('blocks a key after its limit until the window ends', () => {
	const limiter = new RateLimiter(2, 1000);
	expect([limiter.hit('a', 0), limiter.hit('a', 1), limiter.hit('a', 999)]).toEqual([
		true,
		true,
		false
	]);
	expect(limiter.hit('b', 999)).toBe(true);
	expect(limiter.hit('a', 1000)).toBe(true);
});

it('forgets a key on reset', () => {
	const limiter = new RateLimiter(1, 1000);
	limiter.hit('a', 0);
	limiter.reset('a');
	expect(limiter.hit('a', 1)).toBe(true);
});

it('keeps a bounded number of keys', () => {
	const limiter = new RateLimiter(1, 1000, 2);
	limiter.hit('a', 0);
	limiter.hit('b', 0);
	limiter.hit('c', 0);
	expect(limiter.hit('b', 1)).toBe(false);
	expect(limiter.hit('c', 1)).toBe(false);
	expect(limiter.hit('a', 1)).toBe(true);
});
