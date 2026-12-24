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
/** Everything one user can make Claude do; far more than a person learning needs. */
export const claudeLimit = new RateLimiter(120, 60 * MINUTE);
/** What somebody says in a lesson, with every time that they go on after a pause. */
export const talkLimit = new RateLimiter(600, 60 * MINUTE);
/** Words tapped in a text or about to be said that nothing is known about yet. Each is a short question. */
export const lookUpLimit = new RateLimiter(300, 60 * MINUTE);
/** Reading and writing Anki packages keeps the whole server busy. */
export const ankiLimit = new RateLimiter(20, 15 * MINUTE);
/** So does taking the text out of a PDF. */
export const importLimit = new RateLimiter(30, 15 * MINUTE);
/** Lines that nobody has had read aloud before: more than fit into an hour of listening to a book. */
export const voiceLimit = new RateLimiter(3600, 60 * MINUTE);
/** Recordings of somebody saying something. */
export const judgeLimit = new RateLimiter(600, 60 * MINUTE);
/** Keys tried out. Each asks ElevenLabs whether it is one. */
export const keyLimit = new RateLimiter(20, 15 * MINUTE);
export const TOO_MANY_REQUESTS = 'That was a lot in a short time. Take a break and try again later.';
