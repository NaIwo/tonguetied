import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { canKeepSecrets, isStamp, seal, stampOf, unseal } from './secrets.ts';

const place = { userId: 'marek', purpose: 'elevenlabs' };
let folder = '';

beforeEach(() => {
	folder = mkdtempSync(join(tmpdir(), 'secret-test-'));
	vi.stubEnv('TONGUETIED_SECRET', '');
	vi.stubEnv('SECRET_FILE', join(folder, 'key'));
	vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
	vi.unstubAllEnvs();
	rmSync(folder, { recursive: true });
});

it('gives back what it was given, and never looks the same', () => {
	const [one, other] = [seal('sk_ąę', place), seal('sk_ąę', place)];
	expect(unseal(one, place)).toBe('sk_ąę');
	expect(one.equals(other)).toBe(false);
	expect(one.includes('sk_')).toBe(false);
});

it('cannot be read in another place, or once it has been changed', () => {
	const sealed = seal('sk_1', place);
	expect(unseal(sealed, { ...place, userId: 'ola' })).toBeNull();
	expect(unseal(sealed, { ...place, purpose: 'other' })).toBeNull();
	for (let index = 0; index < sealed.length; index++) {
		const changed = Buffer.from(sealed);
		changed[index] = (changed[index] ?? 0) ^ 1;
		expect(unseal(changed, place)).toBeNull();
	}
	for (const length of [0, 1, 20, sealed.length - 1])
		expect(unseal(sealed.subarray(0, length), place)).toBeNull();
});

it('makes up a key at the first start, which only the app can read', () => {
	const sealed = seal('sk_1', place);
	const path = join(folder, 'key');
	expect(statSync(path).mode & 0o777).toBe(0o600);
	const key = readFileSync(path, 'latin1');
	expect(Buffer.from(key, 'base64')).toHaveLength(32);
	// Somebody else in between, and back: as after a new start.
	vi.stubEnv('TONGUETIED_SECRET', 'another one, also long enough to count');
	expect(unseal(sealed, place)).toBeNull();
	vi.stubEnv('TONGUETIED_SECRET', '');
	expect(unseal(sealed, place)).toBe('sk_1');
	expect(readFileSync(path, 'latin1')).toBe(key);
});

it('says that it cannot be read when the key is lost', () => {
	const sealed = seal('sk_1', place);
	vi.stubEnv('SECRET_FILE', join(folder, 'new'));
	expect(unseal(sealed, place)).toBeNull();
	expect(canKeepSecrets()).toBe(true);
});

it('prefers the secret from the environment', () => {
	vi.stubEnv('SECRET_FILE', '');
	vi.stubEnv('TONGUETIED_SECRET', 'x'.repeat(32));
	const sealed = seal('sk_1', place);
	expect(unseal(sealed, place)).toBe('sk_1');
});

it('does not trust a secret that can be guessed', () => {
	vi.stubEnv('TONGUETIED_SECRET', 'changeme');
	expect(canKeepSecrets()).toBe(false);
	expect(() => seal('sk_1', place)).toThrow('at least 32');
});

it('knows its own stamps', () => {
	const stamp = stampOf(place);
	expect(isStamp(stamp, place)).toBe(true);
	for (const wrong of ['', stamp.slice(1), stampOf({ ...place, userId: 'ola' })]) expect(isStamp(wrong, place)).toBe(false);
	vi.stubEnv('SECRET_FILE', '');
	expect(isStamp(stamp, place)).toBe(false);
});

it('keeps nothing without a key, and does not overwrite what it does not understand', () => {
	const path = join(folder, 'odd');
	writeFileSync(path, 'something else');
	for (const file of ['', '/nowhere/key', path]) {
		vi.stubEnv('SECRET_FILE', file);
		expect(canKeepSecrets()).toBe(false);
		expect(() => seal('sk_1', place)).toThrow();
		expect(unseal(Buffer.alloc(60, 1), place)).toBeNull();
	}
	expect(readFileSync(path, 'latin1')).toBe('something else');
});
