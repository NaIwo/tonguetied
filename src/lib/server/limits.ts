import { RateLimiter } from './rate-limit.ts';

const MINUTE = 60_000;

export const TOO_MANY_ATTEMPTS = 'Too many attempts. Wait 15 minutes and try again.';

/** Failed sign-ins for one username from one address. */
export const loginLimit = new RateLimiter(10, 15 * MINUTE);
/** Every sign-in from one address; generous, because a whole household can share it. */
export const loginAddressLimit = new RateLimiter(100, 15 * MINUTE);
export const signupLimit = new RateLimiter(30, 15 * MINUTE);
/** Counts successful changes too, because every one costs two slow hashes. */
export const passwordChangeLimit = new RateLimiter(10, 15 * MINUTE);
