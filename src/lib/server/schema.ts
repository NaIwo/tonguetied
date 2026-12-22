import { sql } from 'drizzle-orm';
import {
	boolean,
	index,
	integer,
	jsonb,
	pgEnum,
	pgTable,
	text,
	timestamp,
	unique,
	uuid
} from 'drizzle-orm/pg-core';
import { LEVELS } from '../levels.ts';
import { TEACHER_STYLES } from '../teacher-styles.ts';
import { DEFAULT_HELPER_MODEL, DEFAULT_TEACHER_MODEL } from '../validation.ts';

const id = () =>
	uuid()
		.primaryKey()
		.default(sql`uuidv7()`);
const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();

export const level = pgEnum('level', LEVELS);
export const teacherStyle = pgEnum('teacher_style', TEACHER_STYLES);
export const author = pgEnum('author', ['teacher', 'learner']);
/** weak: gets it wrong. improving: right with help or most of the time. known: right on their own. */
export const mastery = pgEnum('mastery', ['weak', 'improving', 'known']);

/** The grammatical forms somebody uses about themselves, as in Polish "zrobiłem" or "zrobiłam". */
export const gender = pgEnum('gender', ['masculine', 'feminine']);

export const languages = pgTable('languages', {
	/** BCP 47 tag, also used as the HTML `lang` of words in this language. */
	code: text().primaryKey(),
	/** English name, e.g. "Spanish". */
	name: text().notNull(),
	greeting: text().notNull(),
	rtl: boolean().notNull().default(false),
	/** Whether it can be learned; the others can only be picked as a native language. */
	taught: boolean().notNull().default(true),
	position: integer().notNull()
});

export const users = pgTable('users', {
	id: id(),
	/** The username as typed at sign-up. */
	username: text().notNull(),
	/** Case-folded username; the one that has to be unique. */
	usernameKey: text().notNull().unique(),
	name: text().notNull(),
	passwordHash: text().notNull(),
	/** The language being learned now. Its level and history are in `courses`. */
	learningLanguage: text().references(() => languages.code),
	/** The language explanations are given in. */
	nativeLanguage: text().references(() => languages.code),
	/** Free text, one interest per line. Typed by the user and extended after lessons. */
	interests: text().notNull().default(''),
	/** Noticed in lessons. Null until then, and texts are worded to fit anyone. */
	gender: gender(),
	teacherStyle: teacherStyle().notNull().default('warm'),
	/** Claude Code model names: one talks in lessons, the other greets and reviews. */
	teacherModel: text().notNull().default(DEFAULT_TEACHER_MODEL),
	helperModel: text().notNull().default(DEFAULT_HELPER_MODEL),
	createdAt: createdAt()
});

export const sessions = pgTable(
	'sessions',
	{
		/** SHA-256 of the cookie token, so a leaked table cannot be used to sign in. */
		id: text().primaryKey(),
		userId: uuid()
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		expiresAt: timestamp({ withTimezone: true }).notNull(),
		createdAt: createdAt()
	},
	(table) => [index().on(table.userId), index().on(table.expiresAt)]
);

/** How the teacher starts the next lesson, and answers the learner can pick with one tap. */
export type Opening = { greeting: string; ideas: string[] };

/** One person learning one language. Everything known about their progress hangs off this. */
export const courses = pgTable(
	'courses',
	{
		id: id(),
		userId: uuid()
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		language: text()
			.notNull()
			.references(() => languages.code),
		level: level().notNull(),
		/** Prepared ahead, so that nobody waits for it. Null once used or out of date. */
		opening: jsonb().$type<Opening>(),
		createdAt: createdAt()
	},
	(table) => [unique().on(table.userId, table.language)]
);

/** What a learner can and cannot do yet, e.g. "Telling the time". Kept up to date by reviews. */
export const skills = pgTable(
	'skills',
	{
		id: id(),
		courseId: uuid()
			.notNull()
			.references(() => courses.id, { onDelete: 'cascade' }),
		/** In English, whatever the languages of the learner, so that it stays comparable. */
		name: text().notNull(),
		mastery: mastery().notNull(),
		/** What exactly goes wrong or right, for the next teacher. */
		note: text().notNull(),
		updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow()
	},
	(table) => [unique().on(table.courseId, table.name)]
);

/** A conversation with the teacher. It can be continued at any time. */
export const lessons = pgTable(
	'lessons',
	{
		id: id(),
		courseId: uuid()
			.notNull()
			.references(() => courses.id, { onDelete: 'cascade' }),
		/** Given by the teacher once it is clear what the lesson is about. */
		title: text(),
		/** Session to resume in Claude Code. If it is gone, `messages` are enough to go on. */
		claudeSession: uuid(),
		/** What is worth remembering from it. Written by the last review, for the learner. */
		summary: text(),
		/** What was left for next time. Written by the last review, for the next teacher. */
		next: text(),
		/** The last message covered by a review. Message ids grow with time. */
		reviewedUpTo: uuid(),
		createdAt: createdAt()
	},
	(table) => [index().on(table.courseId)]
);

export const messages = pgTable(
	'messages',
	{
		id: id(),
		lessonId: uuid()
			.notNull()
			.references(() => lessons.id, { onDelete: 'cascade' }),
		author: author().notNull(),
		text: text().notNull(),
		createdAt: createdAt()
	},
	(table) => [index().on(table.lessonId)]
);

/** What a learner got wrong, whichever way of learning noticed it. */
export const mistakes = pgTable(
	'mistakes',
	{
		id: id(),
		courseId: uuid()
			.notNull()
			.references(() => courses.id, { onDelete: 'cascade' }),
		/** The message it was made in, if it was made in a lesson. */
		messageId: uuid().references(() => messages.id, { onDelete: 'cascade' }),
		wrong: text().notNull(),
		right: text().notNull(),
		/** The rule and the likely cause, in a language the learner understands. */
		why: text().notNull(),
		/** When the learner got it right on their own. Until then the teacher comes back to it. */
		fixedAt: timestamp({ withTimezone: true })
	},
	(table) => [index().on(table.courseId), index().on(table.messageId)]
);
