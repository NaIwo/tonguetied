import { expect, it } from 'vitest';
import { describeState } from './begun.ts';
import { describeTime, describeWait, isLate, shareOf } from './making.ts';

it('says how long something takes, no shorter than it is', () => {
	expect([20, 35, 36, 75, 76, 150, 151].map(describeTime)).toEqual([
		...['about half a minute', 'about half a minute', 'about a minute', 'about a minute'],
		...['about two minutes', 'about two minutes', 'a few minutes']
	]);
});

it('counts down, and admits it when that was wrong', () => {
	const after = (since: number) => describeWait({ since, takes: 60 });
	expect(after(0)).toBe('Ready in about a minute.');
	expect(after(30)).toBe('Ready in about half a minute.');
	expect(after(58)).toBe('Ready in a moment.');
	expect(after(80)).toBe('Ready in a moment.');
	expect(after(90)).toBe('This takes longer than usual. It goes on by itself.');
	expect(isLate({ since: 90, takes: 60 })).toBe(true);
});

it('never looks finished before it is', () => {
	expect(shareOf({ since: 30, takes: 60 })).toBe(0.5);
	expect(shareOf({ since: 600, takes: 60 })).toBe(0.9);
	expect(shareOf({ since: 0, takes: 60, written: 3, of: 8 })).toBe(3 / 8);
	expect(shareOf({ since: 0, takes: 60, written: 0, of: 8 })).toBeGreaterThan(0);
});

it('says how far something is', () => {
	const said = (way: 'practice' | 'listening' | 'reading' | 'lesson', state: Parameters<typeof describeState>[0]['state']) =>
		describeState({ way, state, when: 'yesterday' });
	expect(said('practice', { is: 'making', since: 1, takes: 60 })).toBe('Being written');
	expect(said('practice', { is: 'failed', why: 'No.', canRetry: true })).toBe('Could not be made · yesterday');
	expect(said('listening', { is: 'ready' })).toBe('Ready · yesterday');
	expect(said('practice', { is: 'begun', done: 3, of: 8, left: 5 })).toBe('3 of 8 done · yesterday');
	expect(said('practice', { is: 'begun', done: 8, of: 8, left: 2 })).toBe('2 left · yesterday');
	expect(said('listening', { is: 'begun', done: 3, of: 4, left: 1 })).toBe('1 question left · yesterday');
	expect(said('reading', { is: 'begun', done: 2, of: 5 })).toBe('Page 2 of 5 · yesterday');
	expect(said('lesson', { is: 'begun', minutes: 8 })).toBe('yesterday · 8 min');
	expect(said('practice', { is: 'done', right: 6, of: 8 })).toBe('6 of 8 right · yesterday');
	expect(said('reading', { is: 'done' })).toBe('Done · yesterday');
});
