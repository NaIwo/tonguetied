// How long and how hard a text is unless they say otherwise: what they have chosen last in this browser,
// or else for their latest text, on whatever device that was.
import type { Cookies } from '@sveltejs/kit';
import { and, desc, eq, sql } from 'drizzle-orm';
import { isEase, isLength, type Ease, type Length } from '../../reading.ts';
import { db } from '../db.ts';
import { texts } from '../schema.ts';

export type Usual = { length: Length; ease: Ease };

const COOKIE = 'texts';
/** In seconds. */
const YEAR = 365 * 24 * 60 * 60;

export async function usualText(cookies: Cookies, courseId: string): Promise<Usual> {
	const [length = '', ease = ''] = (cookies.get(COOKIE) ?? '').split('.');
	if (isLength(length) && isEase(ease)) return { length, ease };
	const [last] = await db
		.select({ request: texts.request })
		.from(texts)
		.where(and(eq(texts.courseId, courseId), sql`${texts.request} ? 'length'`))
		.orderBy(desc(texts.id))
		.limit(1);
	const asked = last?.request && 'length' in last.request ? last.request : null;
	return { length: asked?.length ?? 'medium', ease: asked?.ease ?? 'usual' };
}

/** "Don't mark my words", in this browser. The menu of a text sets it, too. */
const PLAIN = 'plain-texts';
export const areMarked = (cookies: Cookies) => cookies.get(PLAIN) === undefined;
export function markWords(cookies: Cookies, { protocol }: URL, isOn: boolean) {
	const place = { path: '/reading', secure: protocol === 'https:' };
	if (isOn) cookies.delete(PLAIN, place);
	else cookies.set(PLAIN, '1', { ...place, maxAge: YEAR });
}

/** At home the app may be opened without encryption. */
export const setUsual = (cookies: Cookies, { protocol }: URL, { length, ease }: Usual) =>
	cookies.set(COOKIE, `${length}.${ease}`, { path: '/', secure: protocol === 'https:', maxAge: YEAR });
