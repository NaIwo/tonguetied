import type { Cookies } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { closeDb, db, migrate } from '../db.ts';
import { currentLearner } from '../learner.ts';
import { texts } from '../schema.ts';
import { createUser, setLearningLanguage, setLevel, setNativeLanguage } from '../users.ts';
import { addText } from './store.ts';
import { setUsual, usualText } from './usual.ts';

beforeAll(migrate);
afterAll(closeDb);

it('remembers in this browser how long and hard texts are, and elsewhere goes by the last one', async () => {
	const user = (await createUser('usual', 'good-password'))!;
	await setLearningLanguage(user.id, 'es');
	await setNativeLanguage(user.id, 'pl');
	await setLevel(user.id, 'es', 'A2');
	const { courseId } = (await currentLearner(user.id))!;
	const jar = new Map<string, string>();
	const cookies = {
		get: (name: string) => jar.get(name),
		set: (name: string, value: string) => void jar.set(name, value)
	} as unknown as Cookies;
	expect(await usualText(cookies, courseId)).toEqual({ length: 'medium', ease: 'usual' });
	const id = await addText(courseId, { about: 'cats', length: 'long', ease: 'easier' });
	await addText(courseId);
	expect(await usualText(cookies, courseId)).toEqual({ length: 'long', ease: 'easier' });
	setUsual(cookies, new URL('http://localhost'), { length: 'short', ease: 'harder' });
	expect(await usualText(cookies, courseId)).toEqual({ length: 'short', ease: 'harder' });
	jar.set('texts', 'huge.nonsense');
	await db.delete(texts).where(eq(texts.id, id));
	expect(await usualText(cookies, courseId)).toEqual({ length: 'medium', ease: 'usual' });
});
