import { describe, expect, it } from 'vitest';
import {
	field,
	nameError,
	normalizeName,
	normalizeUsername,
	passwordError,
	usernameError,
	usernameKey
} from './validation.ts';

describe('username', () => {
	it.each(['sam', 'Zoë.Łódź', 'ab_c-9', 'a'.repeat(24), 'さくら'])('accepts %s', (name) => {
		expect(usernameError(name)).toBeUndefined();
	});

	it.each(['', 'ab', 'a'.repeat(25), 'two words', 'a@b.example', '<b>x</b>', 'sam\u200b', '\u3164\u3164\u3164', 'Édith\u034f', '\u0301'.repeat(3), '...'])(
		'rejects %j',
		(name) => {
			expect(usernameError(name)).toBeTypeOf('string');
		}
	);

	it('treats differently typed versions of a name as the same one', () => {
		expect(usernameKey(' Édith ')).toBe(usernameKey('e\u0301dith'));
		expect(usernameKey('ＳＡＭ')).toBe('sam');
		expect(normalizeUsername('  Sam ')).toBe('Sam');
	});
});

describe('password', () => {
	it('checks the length in characters', () => {
		expect(passwordError('1234567', 'sam')).toBeTypeOf('string');
		expect(passwordError('12345678', 'sam')).toBeUndefined();
		expect(passwordError('🦜'.repeat(7), 'sam')).toBeTypeOf('string');
		expect(passwordError('a'.repeat(128), 'sam')).toBeUndefined();
		expect(passwordError('a'.repeat(129), 'sam')).toBeTypeOf('string');
	});

	it('must differ from the username', () => {
		expect(passwordError('Parrot123', 'parrot123')).toBeTypeOf('string');
	});
});

describe('display name', () => {
	it('collapses whitespace', () => {
		expect(normalizeName('  Anna \n Maria ')).toBe('Anna Maria');
	});

	it.each(['Sam', "O'Neil", '李小龍', '👩‍🚀'])('accepts %s', (name) => {
		expect(nameError(name)).toBeUndefined();
	});

	it.each(['', 'a'.repeat(41), 'a\u202eb', 'a\u0000b', '\u200d', '\u3164'])('rejects %j', (name) => {
		expect(nameError(name)).toBeTypeOf('string');
	});
});

it('reads files, missing fields and NUL bytes as empty', () => {
	const data = new FormData();
	data.set('file', new File(['x'], 'x.txt'));
	expect(field(data, 'file')).toBe('');
	data.set('nul', 'a\0b');
	expect(field(data, 'nul')).toBe('');
	expect(field(data, 'missing')).toBe('');
});
