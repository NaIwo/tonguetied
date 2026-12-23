import { expect, it } from 'vitest';
import { firstEmpty } from './fields.ts';

const given = (...parts: [string, string][]) => new Map(parts);

it('finds the first part of an answer that is empty', () => {
	const names = ['number', 'answer0', 'answer1', 'answer2'];
	expect(firstEmpty(names, given(['number', '4']))).toBe('answer0');
	expect(firstEmpty(names, given(['answer0', 'a'], ['answer1', ' '], ['answer2', 'c']))).toBe('answer1');
	expect(firstEmpty(names, given(['answer0', 'a'], ['answer1', 'b'], ['answer2', 'c']))).toBeNull();
});

it('takes one of several with the same name', () => {
	const words = ['answer', 'answer', 'answer', 'skip'];
	expect(firstEmpty(words, [])).toBe('answer');
	expect(firstEmpty(words, given(['answer', '2']))).toBeNull();
});
