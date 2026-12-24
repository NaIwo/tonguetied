import { expect, it } from 'vitest';
import { minutesToLearn, phrasesOf, placeIn, shareOf, type GuidePart } from './learn.ts';

type Asked = Parameters<typeof placeIn>[2][number];
const ask = (number: number, stage: number, result: Asked['result'] = null, isAgain = false): Asked => ({
	...{ number, stage, result, isAgain }
});

it('shows a part first, asks about it, and only then shows the next one', () => {
	const place = (seen: number, asked: Asked[]) => placeIn(2, seen, asked, true);
	const open = [ask(1, 0), ask(2, 0), ask(3, 1)];
	expect(place(0, open)).toEqual({ at: 'part', part: 0 });
	expect(place(1, open)).toEqual({ at: 'question', part: 0, number: 1 });
	expect(place(1, [ask(1, 0, 'right'), ask(2, 0), ask(3, 1)])).toEqual({ at: 'question', part: 0, number: 2 });
	const first = [ask(1, 0, 'right'), ask(2, 0, 'right')];
	expect(place(1, [...first, ask(3, 1)])).toEqual({ at: 'part', part: 1 });
	expect(place(2, [...first, ask(3, 1)])).toEqual({ at: 'question', part: 1, number: 3 });
	expect(place(2, [...first, ask(3, 1, 'wrong')])).toEqual({ at: 'end' });
});

it('brings back what went wrong at the end of its own part', () => {
	// What comes back has a number of its own, after all the others.
	const asked = [ask(1, 0, 'wrong'), ask(2, 0), ask(3, 1), ask(4, 0, null, true)];
	expect(placeIn(2, 1, asked, true)).toEqual({ at: 'question', part: 0, number: 2 });
	asked[1] = ask(2, 0, 'right');
	expect(placeIn(2, 1, asked, true)).toEqual({ at: 'question', part: 0, number: 4 });
	asked[3] = ask(4, 0, 'wrong', true);
	expect(placeIn(2, 1, asked, true)).toEqual({ at: 'part', part: 1 });
});

it('waits for what is still being written', () => {
	expect(placeIn(0, 0, [], false)).toEqual({ at: 'wait' });
	expect(placeIn(1, 1, [ask(1, 0, 'right')], false)).toEqual({ at: 'wait' });
	expect(placeIn(1, 1, [ask(1, 0, 'right')], true)).toEqual({ at: 'end' });
});

it('says how much of it is behind them, whatever comes back', () => {
	expect(shareOf(0, 0, [])).toBe(0);
	const asked = [ask(1, 0, 'wrong'), ask(2, 1)];
	expect(shareOf(2, 1, asked)).toBe(0.5);
	expect(shareOf(2, 1, [...asked, ask(3, 0, null, true)])).toBe(0.5);
	expect(shareOf(2, 2, [ask(1, 0, 'wrong'), ask(2, 1, 'right')])).toBe(1);
});

it('has all phrases in their order, and an idea of the time', () => {
	const phrase = (text: string) => ({ text, means: text, when: '' });
	const parts: GuidePart[] = [
		{ is: 'phrases', phrases: [phrase('uno'), phrase('dos')] },
		{ is: 'talk', where: '', you: 'Sam', voice: 'woman', lines: [] },
		{ is: 'phrases', phrases: [phrase('tres')] }
	];
	expect(phrasesOf(parts).map(({ text }) => text)).toEqual(['uno', 'dos', 'tres']);
	expect(minutesToLearn()).toBe(7);
	expect(minutesToLearn(1, 0)).toBe(1);
});
