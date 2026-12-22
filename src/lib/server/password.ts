import { hash, verify } from '@node-rs/argon2';

// Argon2id with the parameters recommended by OWASP.
const options = { memoryCost: 19456, timeCost: 2, parallelism: 1 };

export const hashPassword = (password: string) => hash(password, options);

let decoy: Promise<string> | undefined;

/**
 * Checks a password. Without a hash (unknown user) it does the same amount of work
 * and fails, so response time does not reveal which usernames exist.
 */
export async function verifyPassword(passwordHash: string | undefined, password: string) {
	decoy ??= hashPassword('decoy');
	const matches = await verify(passwordHash ?? (await decoy), password);
	return passwordHash !== undefined && matches;
}
