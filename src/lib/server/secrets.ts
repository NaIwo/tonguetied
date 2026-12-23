// Encrypts what people entrust to the app, such as a key for ElevenLabs. The key for that is not in
// the database, so that a copy of the database alone gives nothing away.
import { createCipheriv, createDecipheriv, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { linkSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { describeError } from './log.ts';

/** Whose it is and what for. A secret moved to another place in the database cannot be read there. */
export type Place = { userId: string; purpose: string };

const VERSION = 1;
const NONCE = 12;
const TAG = 16;
const LENGTH = 32;
/** Whoever has a copy of the database can try out short ones. */
const SECRET_MIN = 32;

/** The one that is made up at the first start. Never replaced: it may be the wrong volume. */
function fromFile(path: string) {
	const read = () => {
		const kept = Buffer.from(readFileSync(path, 'latin1').trim(), 'base64');
		if (kept.length !== LENGTH) throw new Error(`${path} does not hold a key`);
		return kept;
	};
	try {
		return read();
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
	}
	// Only there once it is complete, and whoever comes second takes the first one.
	const draft = `${path}.${randomBytes(6).toString('hex')}`;
	writeFileSync(draft, randomBytes(LENGTH).toString('base64'), { mode: 0o600, flag: 'wx', flush: true });
	try {
		linkSync(draft, path);
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
	} finally {
		rmSync(draft, { force: true });
	}
	return read();
}

let known: { from: string; key: Buffer } | null = null;

function masterKey() {
	const { TONGUETIED_SECRET: secret, SECRET_FILE: path } = process.env;
	const from = secret ? `secret:${secret}` : `file:${path ?? ''}`;
	if (known?.from === from) return known.key;
	if (!secret && !path) throw new Error('Neither TONGUETIED_SECRET nor SECRET_FILE is set');
	if (secret && secret.length < SECRET_MIN)
		throw new Error(`TONGUETIED_SECRET needs at least ${SECRET_MIN} characters`);
	const key = secret ? scryptSync(secret, 'tonguetied', LENGTH) : fromFile(path as string);
	known = { from, key };
	return key;
}

/** Whether anything can be kept here at all. */
export function canKeepSecrets() {
	try {
		masterKey();
		return true;
	} catch (error) {
		console.error(`Secrets cannot be kept: ${describeError(error)}`);
		return false;
	}
}

const describe = ({ userId, purpose }: Place) => Buffer.from(JSON.stringify([VERSION, userId, purpose]));

/** Something only the pages of this person can know, and which tells nothing. */
export const stampOf = (place: Place) =>
	createHmac('sha256', masterKey()).update('stamp').update(describe(place)).digest('base64url').slice(0, 22);

export function isStamp(text: string, place: Place) {
	try {
		const [given, right] = [Buffer.from(text), Buffer.from(stampOf(place))];
		return given.length === right.length && timingSafeEqual(given, right);
	} catch {
		return false;
	}
}

export function seal(secret: string, place: Place) {
	const nonce = randomBytes(NONCE);
	const cipher = createCipheriv('aes-256-gcm', masterKey(), nonce, { authTagLength: TAG });
	cipher.setAAD(describe(place));
	const sealed = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
	return Buffer.concat([Buffer.from([VERSION]), nonce, cipher.getAuthTag(), sealed]);
}

/** Null if it cannot be read here (any more). Then it has to be entered again. */
export function unseal(sealed: Buffer, place: Place): string | null {
	if (sealed[0] !== VERSION || sealed.length < 1 + NONCE + TAG) return null;
	try {
		const nonce = sealed.subarray(1, 1 + NONCE);
		const decipher = createDecipheriv('aes-256-gcm', masterKey(), nonce, { authTagLength: TAG });
		decipher.setAAD(describe(place));
		decipher.setAuthTag(sealed.subarray(1 + NONCE, 1 + NONCE + TAG));
		return decipher.update(sealed.subarray(1 + NONCE + TAG), undefined, 'utf8') + decipher.final('utf8');
	} catch {
		return null;
	}
}
