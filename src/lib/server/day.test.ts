import { expect, it } from 'vitest';
import { clockIn } from './day.ts';

it('starts a day at four in the morning where the learner is', () => {
	const night = clockIn('Europe/Warsaw', new Date('2026-07-10T01:30:00Z'));
	expect(night.utcOffset).toBe(120);
	expect(night.startOfDay()).toEqual(new Date('2026-07-09T02:00:00Z'));
	expect(night.startOfDay(1)).toEqual(new Date('2026-07-10T02:00:00Z'));

	const morning = clockIn('Europe/Warsaw', new Date('2026-07-10T02:30:00Z'));
	expect(morning.startOfDay()).toEqual(new Date('2026-07-10T02:00:00Z'));
	expect(morning.daysSince(new Date('2026-07-10T01:30:00Z'))).toBe(1);
	expect(morning.daysSince(new Date('2026-07-10T02:10:00Z'))).toBe(0);
});

it('keeps four o’clock when the clocks change', () => {
	const autumn = clockIn('Europe/Warsaw', new Date('2026-10-24T12:00:00Z'));
	expect(autumn.startOfDay()).toEqual(new Date('2026-10-24T02:00:00Z'));
	expect(autumn.startOfDay(1)).toEqual(new Date('2026-10-25T03:00:00Z'));
	expect(clockIn('Asia/Kolkata', new Date('2026-01-01T00:00:00Z')).utcOffset).toBe(330);
});
