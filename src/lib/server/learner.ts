// What the app knows about a person learning a language. Shared by every way of learning.
import { and, desc, eq, isNotNull } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { INTERESTS_MAX } from '../validation.ts';
import type { Level } from '../levels.ts';
import { db } from './db.ts';
import { courses, languages, lessons, messages, mistakes, skills, users, type Topic } from './schema.ts';

export type Skill = Pick<typeof skills.$inferSelect, 'name' | 'mastery' | 'note'>;
type Language = typeof languages.$inferSelect;
export type Learner = {
	userId: string;
	courseId: string;
	name: string;
	level: Level;
	learning: Language;
	native: Language;
	interests: string;
	topics: Topic[];
	teacherModel: string;
	helperModel: string;
};

const native = alias(languages, 'native');
const learners = () =>
	db
		.select({
			userId: users.id,
			courseId: courses.id,
			name: users.name,
			level: courses.level,
			learning: languages,
			native,
			interests: users.interests,
			topics: courses.topics,
			teacherModel: users.teacherModel,
			helperModel: users.helperModel
		})
		.from(courses)
		.innerJoin(users, eq(users.id, courses.userId))
		.innerJoin(languages, eq(languages.code, courses.language))
		.innerJoin(native, eq(native.code, users.nativeLanguage));

/** The user with the language they are learning now. Null until the settings are filled in. */
export async function currentLearner(userId: string): Promise<Learner | null> {
	const [learner] = await learners().where(
		and(eq(users.id, userId), eq(courses.language, users.learningLanguage))
	);
	return learner ?? null;
}

export async function learnerOfCourse(courseId: string): Promise<Learner> {
	const [learner] = await learners().where(eq(courses.id, courseId));
	if (!learner) throw new Error('This course does not exist');
	return learner;
}

export const listSkills = (courseId: string): Promise<Skill[]> =>
	db
		.select({ name: skills.name, mastery: skills.mastery, note: skills.note })
		.from(skills)
		.where(eq(skills.courseId, courseId))
		.orderBy(desc(skills.updatedAt));

/** Adds skills, or updates the ones with the same name. */
export async function saveSkills(courseId: string, changes: Skill[]) {
	const known = new Map((await listSkills(courseId)).map(({ name }) => [name.toLowerCase(), name]));
	for (const { name, mastery, note } of changes) {
		const values = { mastery, note, updatedAt: new Date() };
		const savedName = known.get(name.toLowerCase()) ?? name;
		known.set(name.toLowerCase(), savedName);
		await db
			.insert(skills)
			.values({ courseId, name: savedName, ...values })
			.onConflictDoUpdate({ target: [skills.courseId, skills.name], set: values });
	}
}

/** Adds interests to the ones the user has typed, as long as they fit. */
export async function addInterests(userId: string, found: string[]) {
	await db.transaction(async (tx) => {
		const [user] = await tx
			.select({ interests: users.interests })
			.from(users)
			.where(eq(users.id, userId))
			.for('update');
		if (!user) return;
		let { interests } = user;
		for (const interest of found.map((text) => text.replace(/\s+/g, ' ').trim())) {
			if (!interest || interests.toLowerCase().includes(interest.toLowerCase())) continue;
			const longer = interests.trim() ? `${interests.trimEnd()}\n${interest}` : interest;
			if (longer.length <= INTERESTS_MAX) interests = longer;
		}
		await tx.update(users).set({ interests }).where(eq(users.id, userId));
	});
}

export const saveTopics = (courseId: string, topics: Topic[]) =>
	db.update(courses).set({ topics }).where(eq(courses.id, courseId));

/** Everything Claude should know about the learner, as plain text for a prompt. */
export async function describeLearner(learner: Learner) {
	const { courseId, name, level, learning, native, interests } = learner;
	const [known, recentLessons, recentMistakes] = await Promise.all([
		listSkills(courseId),
		db
			.select({ title: lessons.title, date: lessons.createdAt })
			.from(lessons)
			.where(and(eq(lessons.courseId, courseId), isNotNull(lessons.title)))
			.orderBy(desc(lessons.id))
			.limit(15),
		db
			.select({ wrong: mistakes.wrong, right: mistakes.right })
			.from(mistakes)
			.innerJoin(messages, eq(messages.id, mistakes.messageId))
			.innerJoin(lessons, eq(lessons.id, messages.lessonId))
			.where(eq(lessons.courseId, courseId))
			.orderBy(desc(mistakes.id))
			.limit(20)
	]);
	const skillsThatAre = (mastery: Skill['mastery']) =>
		known.filter((skill) => skill.mastery === mastery).slice(0, 40);
	const list = (title: string, items: string[]) =>
		`${title}:\n${items.map((item) => `- ${item}`).join('\n') || '- nothing yet'}`;

	return [
		`Name: ${name}`,
		`Learning: ${learning.name}, level ${level} (CEFR)`,
		`Native language: ${native.name}`,
		list('Interests', interests.split('\n').filter((line) => line.trim())),
		list('Gets wrong', skillsThatAre('weak').map(({ name, note }) => `${name}: ${note}`)),
		list('Getting better at', skillsThatAre('improving').map(({ name, note }) => `${name}: ${note}`)),
		list('Knows', skillsThatAre('known').map(({ name }) => name)),
		list('Latest mistakes', recentMistakes.map(({ wrong, right }) => `"${wrong}", should be "${right}"`)),
		list('Latest lessons, newest first', recentLessons.map(({ title, date }) => `${title} (${date.toISOString().slice(0, 10)})`))
	].join('\n\n');
}
