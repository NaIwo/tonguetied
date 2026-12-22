import { sql } from 'drizzle-orm';
import { boolean, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();

export const languages = pgTable('languages', {
	/** BCP 47 tag, also used as the HTML `lang` of words in this language. */
	code: text().primaryKey(),
	/** English name, e.g. "Spanish". */
	name: text().notNull(),
	greeting: text().notNull(),
	rtl: boolean().notNull().default(false),
	position: integer().notNull()
});

export const users = pgTable('users', {
	id: uuid()
		.primaryKey()
		.default(sql`uuidv7()`),
	/** The username as typed at sign-up. */
	username: text().notNull(),
	/** Case-folded username; the one that has to be unique. */
	usernameKey: text().notNull().unique(),
	name: text().notNull(),
	passwordHash: text().notNull(),
	learningLanguage: text().references(() => languages.code),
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
