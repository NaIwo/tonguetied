import { expect, it } from 'vitest';
import { describeError } from './log.ts';

it('keeps what somebody has sent on one line', () => {
	const [first, second] = describeError(new Error('invalid: "x\nFORGED\r\nLINE"')).split('\n');
	expect(first).toBe('Error: invalid: "x FORGED LINE"');
	expect(second).toMatch(/^\s+at /);
	expect(describeError('x')).toBe('Unknown error');
});
