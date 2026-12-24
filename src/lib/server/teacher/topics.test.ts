import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { closeDb, db, migrate } from '../db.ts';
import { currentLearner, type Learner } from '../learner.ts';
import { clips, lessons, messages, textPages, texts, users } from '../schema.ts';
import { createUser, setLearningLanguage, setLevel, setNativeLanguage } from '../users.ts';
import { describeTopic, readTopic, type Topic } from './topics.ts';

const learn = async (id: string, language: string) => {
	await setLearningLanguage(id, language);
	await setLevel(id, language, 'A1');
	return (await currentLearner(id)) as Learner;
};
const newLearner = async (name: string) => {
	const user = await createUser(name, 'good-password');
	if (!user) throw new Error('username taken');
	await setNativeLanguage(user.id, 'pl');
	return learn(user.id, 'es');
};
const only = async <T>(rows: Promise<T[]>) => (await rows)[0] as T;

let sam: Learner;
beforeAll(migrate);
beforeEach(async () => {
	await db.delete(users);
	sam = await newLearner('Sam');
});
afterAll(closeDb);

async function haveAll(body = 'Ana come pan.'): Promise<Topic[]> {
	const { courseId } = sam;
	const lesson = await only(db.insert(lessons).values({ courseId, title: 'Food' }).returning());
	await db.insert(messages).values({ lessonId: lesson.id, author: 'teacher', text: body });
	const text = await only(db.insert(texts).values({ courseId, title: 'Pan' }).returning());
	await db.insert(textPages).values({ textId: text.id, number: 1, body });
	const lines = [{ speaker: 'Ana', voice: 'woman' as const, text: body, spoken: '', meaning: '' }];
	const clip = await only(
		db.insert(clips).values({ courseId, title: 'At a bar', form: 'conversation', about: '', situation: 'Two friends.', lines }).returning()
	);
	return [{ kind: 'lesson', id: lesson.id }, { kind: 'text', id: text.id }, { kind: 'recording', id: clip.id }];
}

it('tells the teacher what a lesson, a text or a recording was about', async () => {
	const [lesson, text, recording] = await Promise.all((await haveAll()).map((topic) => describeTopic(sam, topic)));
	expect(lesson).toMatch(/"Food"[\s\S]*Teacher: Ana come pan\./);
	expect(text).toMatch(/"Pan"[\s\S]*Ana come pan\./);
	expect(recording).toMatch(/"At a bar"\. Two friends\.[\s\S]*Ana: Ana come pan\./);
});

it('knows nothing of what belongs to others, or to another language', async () => {
	const topics = await haveAll();
	const eva = await newLearner('Eva');
	const inItalian = await learn(sam.userId, 'it');
	for (const topic of topics) {
		expect(await describeTopic(eva, topic)).toBe('');
		expect(await describeTopic(inItalian, topic)).toBe('');
	}
});

it('keeps the end of what is too long', async () => {
	for (const topic of await haveAll(`First. ${'bla '.repeat(2000)}Last.`)) {
		const about = await describeTopic(sam, topic);
		expect(about).toMatch(/\[…\][\s\S]*Last\.\n/);
		expect(about).not.toContain('First.');
		expect(about.length).toBeLessThan(7000);
	}
});

it('reads only what it knows', () => {
	expect(readTopic('recording:a')).toEqual({ kind: 'recording', id: 'a' });
	for (const odd of ['', 'a', 'word:a', ':a']) expect(readTopic(odd)).toBeNull();
});
