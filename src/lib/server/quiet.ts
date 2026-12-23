// "Can't talk now": for a while nobody is asked to say anything aloud, in this browser only.
import type { Cookies } from '@sveltejs/kit';

const COOKIE = 'quiet';
/** In seconds. */
const WHILE = 60 * 60;

export const isQuiet = (cookies: Cookies) => cookies.get(COOKIE) !== undefined;

/** At home the app may be opened without encryption. */
const place = (url: URL) => ({ path: '/', secure: url.protocol === 'https:' });
export const beQuiet = (cookies: Cookies, url: URL) =>
	cookies.set(COOKIE, '1', { ...place(url), maxAge: WHILE });
export const canTalkAgain = (cookies: Cookies, url: URL) => cookies.delete(COOKIE, place(url));
