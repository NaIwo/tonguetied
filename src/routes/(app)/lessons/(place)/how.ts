// "Speak | Write" on Talk: how everything begins that they begin there, in this browser.
import type { Cookies } from '@sveltejs/kit';

const COOKIE = 'talk';
const WRITE = 'write';
const YEAR = 60 * 60 * 24 * 365;

export const wantsToWrite = (cookies: Cookies) => cookies.get(COOKIE) === WRITE;

export const remember = (cookies: Cookies, how: 'speak' | 'write', { protocol }: URL) =>
	cookies.set(COOKIE, how, { path: '/lessons', maxAge: YEAR, secure: protocol === 'https:' });
