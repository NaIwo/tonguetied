import { sql } from 'drizzle-orm';
import {
	boolean,
	customType,
	date,
	doublePrecision,
	index,
	integer,
	jsonb,
	pgEnum,
	pgTable,
	primaryKey,
	real,
	smallint,
	text,
	timestamp,
	unique,
	uuid
} from 'drizzle-orm/pg-core';
import { CARD_DESIGNS } from '../card-designs.ts';
import { IN_WRITING } from '../corrections.ts';
import type { Checked } from '../exercises/check.ts';
import { ANSWER_MODES, RESULTS, type Exercise, type ExerciseKind } from '../exercises/types.ts';
import { CLIP_FORMS, type Line } from '../listening.ts';
import type { GuidePart } from '../learn.ts';
import { LEVELS } from '../levels.ts';
import { PURPOSES, QUALITIES, type Cast, type Problem } from '../natural.ts';
import {
	JUDGES,
	PRONUNCIATION_LIMIT,
	type AzureRegion,
	type HeardSound,
	type PronunciationProblem
} from '../pronunciation.ts';
import { NOTE_KINDS, type Cue, type Gloss, type Ease, type Idea, type Kind, type Length, type Section } from '../reading.ts';
import type { Drawing } from '../drawings.ts';
import { TEACHER_STYLES } from '../teacher-styles.ts';
import { DEFAULT_HELPER_MODEL, DEFAULT_TEACHER_MODEL } from '../validation.ts';
import { CARD_STATES, DIRECTIONS, LINKS, WORD_KINDS } from '../words.ts';
import { WORK_KINDS } from '../making.ts';
import type { PackageSummary } from './anki/describe.ts';
import type { AnkiPackage } from './anki/types.ts';
import type { Topic } from './teacher/topics.ts';

const bytes = customType<{ data: Buffer }>({ dataType: () => 'bytea' });

const id = () =>
	uuid()
		.primaryKey()
		.default(sql`uuidv7()`);
/** Addresses of what Claude has looked up for it. */
const sources = () => text().array().notNull().default([]);
const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();

export const level = pgEnum('level', LEVELS);
export const teacherStyle = pgEnum('teacher_style', TEACHER_STYLES);
export const author = pgEnum('author', ['teacher', 'learner']);
/** weak: gets it wrong. improving: right with help or most of the time. known: right on their own. */
export const mastery = pgEnum('mastery', ['weak', 'improving', 'known']);

/** The grammatical forms somebody uses about themselves, as in Polish "zrobiłem" or "zrobiłam". */
export const gender = pgEnum('gender', ['masculine', 'feminine']);

export const cardDesign = pgEnum('card_design', CARD_DESIGNS);
export const direction = pgEnum('direction', DIRECTIONS);
export const cardState = pgEnum('card_state', CARD_STATES);
export const wordKind = pgEnum('word_kind', WORD_KINDS);
export const wordLink = pgEnum('word_link', LINKS);
export const noteKind = pgEnum('note_kind', NOTE_KINDS);
export const answerMode = pgEnum('answer_mode', ANSWER_MODES);
export const result = pgEnum('result', RESULTS);
export const clipForm = pgEnum('clip_form', CLIP_FORMS);
/** done: shown by what they did. claimed: they say so. skipped: they do not want it. */
export const unitState = pgEnum('unit_state', ['done', 'claimed', 'skipped']);
export const quality = pgEnum('quality', QUALITIES);
export const purpose = pgEnum('purpose', PURPOSES);
export const judge = pgEnum('judge', JUDGES);
export const workKind = pgEnum('work_kind', WORK_KINDS);
export const inWriting = pgEnum('in_writing', IN_WRITING);
/** In the order they were added, as another one would mean a migration. */
export const aloud = pgEnum('aloud', ['matters', 'all', 'never']);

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
	/** How much of what they get wrong they want to know at once, see corrections.ts. */
	correctsInWriting: inWriting().notNull().default('all'),
	correctsAloud: aloud().notNull().default('matters'),
	correctsPronunciation: boolean().notNull().default(true),
	/** Claude Code model names: one talks in lessons, the other greets and reviews. */
	teacherModel: text().notNull().default(DEFAULT_TEACHER_MODEL),
	helperModel: text().notNull().default(DEFAULT_HELPER_MODEL),
	/** Whether Claude may look things up. */
	searchesWeb: boolean().notNull().default(true),
	cardDesign: cardDesign().notNull().default('tongue'),
	/** Which way round new flashcards ask. Null for both. */
	cardDirection: direction(),
	/** The same limits and the same meaning as in Anki. */
	newPerDay: integer().notNull().default(20),
	reviewsPerDay: integer().notNull().default(200),
	/** The share of answers to get right; a higher one means shorter intervals. In percent. */
	retention: smallint().notNull().default(90),
	/** Whether the path in path.ts decides what comes next. */
	followPath: boolean().notNull().default(true),
	/** How exercises are answered, unless they say otherwise. */
	answerMode: answerMode().notNull().default('choose'),
	/** Whether a missing accent is a mistake. */
	strictAccents: boolean().notNull().default(false),
	/** How many exercises make a round. */
	roundLength: smallint().notNull().default(8),
	/** Kinds of exercises they do not want. */
	unwantedKinds: text().array().$type<ExerciseKind[]>().notNull().default([]),
	/** How fast recordings are played, in percent. */
	listeningSpeed: smallint().notNull().default(100),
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
export type Opening = {
	greeting: string;
	ideas: string[];
	/** The unit whose guided lesson they must have seen to answer it. */
	after?: string | undefined;
};

/** A word as Claude writes it, before it is saved. */
export type WordDraft = {
	term: string;
	meaning: string;
	kind: (typeof WORD_KINDS)[number];
	topic: string;
	example: string;
	exampleMeaning: string;
	note: string;
	related: { term: string; how: (typeof LINKS)[number] }[];
};
/** Words written for a topic, until the learner has gone through them. */
/** The id tells a page that is out of date from the current one. */
export type Proposal = { id: string; topic: string; words: WordDraft[] };

/** Those to show first in front. See reading/ideas.ts. */
export type Shelves = Partial<Record<Section, Idea[]>>;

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
		/** The unit they have picked to go on with. Null for the first open one. */
		unit: text(),
		/** When they started the path again. Nothing they said before that counts for it. */
		pathBegunAt: timestamp({ withTimezone: true }),
		/** Prepared ahead, so that nobody waits for it. Null once used or out of date. */
		opening: jsonb().$type<Opening>(),
		proposal: jsonb().$type<Proposal>(),
		/** Ideas for topics to learn words from. Null when there are none left. */
		topics: jsonb().$type<string[]>(),
		/** Ideas for texts to read, for each section. Null until there are some. */
		textIdeas: jsonb().$type<Shelves>(),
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

/**
 * How far a learner has got with what a unit is for. One row for each, updated in place, and only
 * when there is anything to say.
 */
export const canDos = pgTable(
	'can_dos',
	{
		courseId: uuid()
			.notNull()
			.references(() => courses.id, { onDelete: 'cascade' }),
		/** See path.ts. */
		unit: text().notNull(),
		/** The place in `can` of the unit. */
		can: smallint().notNull(),
		/** Adds up what they have done; 1 is something they wrote right on their own. */
		score: real().notNull().default(0),
		/** How often, apart from each other. */
		occasions: smallint().notNull().default(0),
		/** Whether they have ever said or written it themselves, and not only picked it. */
		produced: boolean().notNull().default(false),
		/** How many days to leave it alone for, longer every time. 0 until it is shown. */
		pause: smallint().notNull().default(0),
		/** When it is worth coming back to. Null until it is shown. */
		due: timestamp({ withTimezone: true }),
		/** When it last counted as an occasion. */
		countedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [primaryKey({ columns: [table.courseId, table.unit, table.can] })]
);

/** Units that are over, one way or another. The others are open. */
export const unitStates = pgTable(
	'unit_states',
	{
		courseId: uuid()
			.notNull()
			.references(() => courses.id, { onDelete: 'cascade' }),
		unit: text().notNull(),
		state: unitState().notNull(),
		at: timestamp({ withTimezone: true }).notNull().defaultNow()
	},
	(table) => [primaryKey({ columns: [table.courseId, table.unit] })]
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
		/** The unit of the path it is for, if it is for one. */
		unit: text(),
		/** What they have just finished and want to talk about. It may be gone by now. */
		topic: jsonb().$type<Topic>(),
		/** Of its greeting: what else they could begin with. */
		ideas: text().array().notNull().default([]),
		/** Session to resume in Claude Code. If it is gone, `messages` are enough to go on. */
		claudeSession: uuid(),
		/** What is worth remembering from it. Written by the last review, for the learner. */
		summary: text(),
		/** What was left for next time. Written by the last review, for the next teacher. */
		next: text(),
		/**
		 * The last message covered by a review. Message ids grow with time. If the last of all is not, they
		 * have only left it, and can go on.
		 */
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
		sources: sources(),
		/** What their browser calls the recording they said it in. Null if they wrote it. */
		takeId: uuid().unique(),
		/** Words of it that somebody would not have understood the way they said them. */
		mispronounced: text().array().notNull().default([]),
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
		/** They only want to see it once the lesson is over. */
		isHeld: boolean().notNull().default(false),
		/** When the learner got it right on their own. Until then the teacher comes back to it. */
		fixedAt: timestamp({ withTimezone: true })
	},
	(table) => [index().on(table.courseId), index().on(table.messageId)]
);

/** Words that sounded like something else when a learner said them. The recording is never kept. */
export const hardWords = pgTable(
	'hard_words',
	{
		courseId: uuid()
			.notNull()
			.references(() => courses.id, { onDelete: 'cascade' }),
		/** In small letters. */
		word: text().notNull(),
		/** What they were saying the last time it went wrong. */
		said: text().notNull(),
		/** What was off then, as far as the judge knew. */
		sounds: jsonb().$type<HeardSound[]>().notNull().default([]),
		/** The word that it sounded like then, if that is known. */
		like: text(),
		times: integer().notNull().default(1),
		/** How often it has been fine since, each time after a longer while. */
		step: smallint().notNull().default(0),
		dueAt: timestamp({ withTimezone: true }).notNull(),
		/** They say that it was right, so it is not mentioned again. */
		isFine: boolean().notNull().default(false),
		updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow()
	},
	(table) => [primaryKey({ columns: [table.courseId, table.word] })]
);

/** What Claude was asked to write, or which text to make easier. */
export type TextRequest =
	| {
			about: string;
			length: Length;
			/** Left out where Claude is to choose what fits, until it has. */
			kind?: Kind;
			ease?: Ease;
			/** What is on its cover. */
			drawing?: Drawing;
			/** The story that it goes on with. */
			after?: string;
	  }
	| { easier: string };

/** Something to read: written by Claude, or brought by the learner. */
export const texts = pgTable(
	'texts',
	{
		id: id(),
		courseId: uuid()
			.notNull()
			.references(() => courses.id, { onDelete: 'cascade' }),
		/** Empty while it is being written or read from a file. It has no pages then either. */
		title: text().notNull().default(''),
		/** Null for a text the learner has brought. */
		request: jsonb().$type<TextRequest>(),
		/** The unit of the path it is for, if it is for one. */
		unit: text(),
		sources: sources(),
		/** The page that was open last. */
		position: integer().notNull().default(1),
		/** When a page was last open. */
		readAt: timestamp({ withTimezone: true }),
		/** When they said they were done with it. */
		finishedAt: timestamp({ withTimezone: true }),
		createdAt: createdAt()
	},
	(table) => [index().on(table.courseId)]
);

export const textPages = pgTable(
	'text_pages',
	{
		id: id(),
		textId: uuid()
			.notNull()
			.references(() => texts.id, { onDelete: 'cascade' }),
		/** Counted from 1. */
		number: integer().notNull(),
		/** Paragraphs with an empty line between them; headings start with "## ". */
		body: text().notNull(),
		/** What the words mean, in the order they were explained in. */
		glosses: jsonb().$type<Gloss[]>().notNull().default([]),
		/** How what is said on it sounds, for voices that can act. */
		tones: jsonb().$type<Cue[]>().notNull().default([]),
		/** Whether Claude has gone through the whole page, and not only single words. */
		isExplained: boolean().notNull().default(false)
	},
	(table) => [unique().on(table.textId, table.number)]
);

/** Something the learner asked about a passage of a text. */
export const notes = pgTable(
	'notes',
	{
		id: id(),
		pageId: uuid()
			.notNull()
			.references(() => textPages.id, { onDelete: 'cascade' }),
		/** Where the passage starts on the page. */
		start: integer().notNull(),
		quote: text().notNull(),
		kind: noteKind().notNull(),
		/** In their own words. Empty for the other kinds. */
		question: text().notNull().default(''),
		answer: text(),
		sources: sources(),
		createdAt: createdAt()
	},
	(table) => [index().on(table.pageId)]
);

/** Something to listen to. The sound is made from its lines when it is needed, see voice/. */
export const clips = pgTable(
	'clips',
	{
		id: id(),
		courseId: uuid()
			.notNull()
			.references(() => courses.id, { onDelete: 'cascade' }),
		/** Empty while it is being written. It has no lines then either. */
		title: text().notNull().default(''),
		/** Null until it is written, when they left it open. */
		form: clipForm(),
		/** Who talks to whom and where, in the language of explanations. */
		situation: text().notNull().default(''),
		/** What the learner asked for. Empty when they left it open. */
		about: text().notNull().default(''),
		unit: text(),
		lines: jsonb().$type<Line[]>().notNull().default([]),
		sources: sources(),
		createdAt: createdAt()
	},
	(table) => [index().on(table.courseId)]
);

/**
 * Guided lessons, see learn/: one for each unit of the path somebody has come to, written ahead. What is in
 * it is also what other ways of learning may take as known, see learn/taught.ts.
 */
export const guides = pgTable(
	'guides',
	{
		id: id(),
		courseId: uuid()
			.notNull()
			.references(() => courses.id, { onDelete: 'cascade' }),
		unit: text().notNull(),
		/** In the order in which they are shown. More may come while it is being written. */
		parts: jsonb().$type<GuidePart[]>().notNull().default([]),
		/** How many of them they have gone on from. */
		seen: smallint().notNull().default(0),
		createdAt: createdAt(),
		/** When they came to its end for the first time. It stays when they do it again. */
		finishedAt: timestamp({ withTimezone: true })
	},
	(table) => [unique().on(table.courseId, table.unit)]
);

/** A few exercises in a row: on their own, about something to listen to, or in a guided lesson. */
export const rounds = pgTable(
	'rounds',
	{
		id: id(),
		courseId: uuid()
			.notNull()
			.references(() => courses.id, { onDelete: 'cascade' }),
		clipId: uuid().references(() => clips.id, { onDelete: 'cascade' }),
		guideId: uuid().references(() => guides.id, { onDelete: 'cascade' }),
		unit: text(),
		/** What the learner asked for. Empty when they left it open. */
		about: text().notNull().default(''),
		/** Null for a mix. */
		kind: text().$type<ExerciseKind>(),
		mode: answerMode().notNull(),
		/** How many exercises they asked for. */
		length: smallint().notNull().default(8),
		createdAt: createdAt(),
		finishedAt: timestamp({ withTimezone: true })
	},
	(table) => [index().on(table.courseId), index().on(table.clipId), index().on(table.guideId)]
);

export const exercises = pgTable(
	'exercises',
	{
		id: id(),
		roundId: uuid()
			.notNull()
			.references(() => rounds.id, { onDelete: 'cascade' }),
		/** Counted from 1. */
		number: smallint().notNull(),
		/** With the right answers, so it never goes to the browser as it is before it is answered. */
		content: jsonb().$type<Exercise>().notNull(),
		answer: text(),
		result: result(),
		/** What differed, as it was seen then. Without it for answers from before it was kept. */
		checked: jsonb().$type<Checked>(),
		/** Whether they had a hint, which says less about what they can do. */
		helped: boolean().notNull().default(false),
		answeredAt: timestamp({ withTimezone: true })
	},
	(table) => [unique().on(table.roundId, table.number)]
);

/**
 * What Claude makes for somebody, and how that went: a row for each round, recording and text, see
 * works.ts. Without an end and without a job, it was cut off when the app stopped.
 */
export const works = pgTable(
	'works',
	{
		id: id(),
		courseId: uuid()
			.notNull()
			.references(() => courses.id, { onDelete: 'cascade' }),
		kind: workKind().notNull(),
		/** Which of these it is. */
		roundId: uuid()
			.unique()
			.references(() => rounds.id, { onDelete: 'cascade' }),
		clipId: uuid()
			.unique()
			.references(() => clips.id, { onDelete: 'cascade' }),
		textId: uuid()
			.unique()
			.references(() => texts.id, { onDelete: 'cascade' }),
		guideId: uuid()
			.unique()
			.references(() => guides.id, { onDelete: 'cascade' }),
		/** What makes one take longer than another of its kind, such as the number of exercises. */
		size: smallint().notNull().default(0),
		startedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
		endedAt: timestamp({ withTimezone: true }),
		/** Why nothing came of it, as they are told. */
		failure: text(),
		/** When they first saw something of it. */
		openedAt: timestamp({ withTimezone: true })
	},
	(table) => [index().on(table.courseId), index().on(table.kind, table.endedAt)]
);

/** The vocabulary of a course: everything the learner has saved, is learning or knows. */
export const words = pgTable(
	'words',
	{
		id: id(),
		courseId: uuid()
			.notNull()
			.references(() => courses.id, { onDelete: 'cascade' }),
		/** As in a dictionary, with the article where there is one: "la mano". */
		term: text().notNull(),
		/** What makes two spellings the same word, see words/keys.ts. */
		key: text().notNull(),
		/** The gender its article shows, which tells "el capital" from "la capital". Or empty. */
		article: text().notNull().default(''),
		/** Other forms it was saved as, such as "manzanas" for "la manzana"; see keys.ts. */
		forms: text().array().notNull().default([]),
		/** In the native language. Empty until Claude has filled it in. */
		meaning: text().notNull().default(''),
		kind: wordKind().notNull().default('other'),
		/** In the language of explanations. Empty when there is none. */
		topic: text().notNull().default(''),
		example: text().notNull().default(''),
		exampleMeaning: text().notNull().default(''),
		note: text().notNull().default(''),
		/** The learner says they know it. It is then neither asked nor proposed. */
		known: boolean().notNull().default(false),
		/** Saved as it was found, so Claude still has to complete it. */
		draft: boolean().notNull().default(false),
		/** The sentence it was found in, for completing it. */
		context: text().notNull().default(''),
		/** The lesson it was saved in. */
		lessonId: uuid().references(() => lessons.id, { onDelete: 'set null' }),
		/** Or the text. */
		textId: uuid().references(() => texts.id, { onDelete: 'set null' }),
		/** The note in Anki it was imported from. */
		ankiGuid: text(),
		/** Notes in Anki of words that have been joined with this one. */
		ankiAliases: text().array().notNull().default([]),
		/** Where it is in Anki, if it is there. */
		ankiDeck: text(),
		exportedAt: timestamp({ withTimezone: true }),
		createdAt: createdAt(),
		/** When the text last changed. */
		updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		unique().on(table.courseId, table.key, table.article),
		index().on(table.lessonId),
		index().on(table.textId)
	]
);

/** Words worth seeing together. Stored once for a pair, with the smaller id first. */
export const wordLinks = pgTable(
	'word_links',
	{
		wordId: uuid()
			.notNull()
			.references(() => words.id, { onDelete: 'cascade' }),
		otherId: uuid()
			.notNull()
			.references(() => words.id, { onDelete: 'cascade' }),
		how: wordLink().notNull()
	},
	(table) => [primaryKey({ columns: [table.wordId, table.otherId] }), index().on(table.otherId)]
);

/** A flashcard: a word asked in one direction. Works like a card in Anki, see words/schedule.ts. */
export const cards = pgTable(
	'cards',
	{
		id: id(),
		wordId: uuid()
			.notNull()
			.references(() => words.id, { onDelete: 'cascade' }),
		direction: direction().notNull(),
		state: cardState().notNull().default('new'),
		due: timestamp({ withTimezone: true }).notNull().defaultNow(),
		/** Days between the last review and the next one; 0 while it is new or being learned. */
		interval: integer().notNull().default(0),
		/** The memory of FSRS. Null for new cards. */
		stability: doublePrecision(),
		difficulty: doublePrecision(),
		/** Which learning step it is on. */
		step: smallint().notNull().default(0),
		reps: integer().notNull().default(0),
		lapses: integer().notNull().default(0),
		lastReview: timestamp({ withTimezone: true }),
		suspended: boolean().notNull().default(false)
	},
	(table) => [unique().on(table.wordId, table.direction)]
);

/** What a card was like before a review. */
export type CardBefore = Pick<
	typeof cards.$inferSelect,
	'state' | 'interval' | 'stability' | 'difficulty' | 'step' | 'reps' | 'lapses'
> & { due: string; lastReview: string | null };

export const reviews = pgTable(
	'reviews',
	{
		id: id(),
		cardId: uuid()
			.notNull()
			.references(() => cards.id, { onDelete: 'cascade' }),
		at: timestamp({ withTimezone: true }).notNull().defaultNow(),
		/** 1 again, 2 hard, 3 good, 4 easy. */
		rating: smallint().notNull(),
		/** The state before the answer. */
		state: cardState().notNull(),
		/** Days until the next review that followed from it; 0 while it is being learned. */
		interval: integer().notNull(),
		/** How long the answer took, in milliseconds. */
		took: integer().notNull().default(0),
		/** For taking the answer back, on the same day. Null after that and for reviews from Anki. */
		before: jsonb().$type<CardBefore>()
	},
	(table) => [unique().on(table.cardId, table.at), index().on(table.at)]
);

/** An Anki package that was uploaded and waits for the learner to say what to do with it. */
export const imports = pgTable('imports', {
	/** One at a time is enough; the next one replaces it. */
	courseId: uuid()
		.primaryKey()
		.references(() => courses.id, { onDelete: 'cascade' }),
	name: text().notNull(),
	/** For the page that asks about it; the content can be long. */
	summary: jsonb().$type<PackageSummary>().notNull(),
	content: jsonb().$type<AnkiPackage>().notNull(),
	createdAt: createdAt()
});

/** A question asked on the side of a lesson. It is not a part of the conversation. */
export const asides = pgTable(
	'asides',
	{
		id: id(),
		lessonId: uuid()
			.notNull()
			.references(() => lessons.id, { onDelete: 'cascade' }),
		/** The message it is about. */
		messageId: uuid()
			.notNull()
			.references(() => messages.id, { onDelete: 'cascade' }),
		quote: text().notNull().default(''),
		question: text().notNull(),
		answer: text(),
		sources: sources(),
		createdAt: createdAt()
	},
	(table) => [index().on(table.lessonId), index().on(table.messageId)]
);

/** What Claude has been used for, added up by day, to see what costs how much. */
export const usage = pgTable(
	'usage',
	{
		userId: uuid()
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		day: date({ mode: 'string' }).notNull().defaultNow(),
		/** Such as "lesson" or "practice". */
		task: text().notNull(),
		model: text().notNull(),
		calls: integer().notNull().default(0),
		/** Tokens: read anew, written to the cache, read from it, and answered. */
		input: integer().notNull().default(0),
		cacheWrites: integer().notNull().default(0),
		cacheReads: integer().notNull().default(0),
		output: integer().notNull().default(0)
	},
	(table) => [primaryKey({ columns: [table.userId, table.day, table.task, table.model] })]
);

/** What has been read aloud, so that nothing is spoken, or paid for, twice. See `voice/cache.ts`. */
export const sounds = pgTable(
	'sounds',
	{
		/** Made of the voice, the language and the text. */
		key: text().primaryKey(),
		sound: bytes().notNull(),
		size: integer().notNull(),
		/** When each of its words begins, in seconds, if whoever made it has said so. */
		words: real().array(),
		/** Who has paid for it, if anybody. Then it is theirs alone, and goes last. */
		userId: uuid().references(() => users.id, { onDelete: 'cascade' }),
		/** Right to about a day. */
		usedAt: timestamp({ withTimezone: true }).notNull().defaultNow()
	},
	(table) => [index().on(table.usedAt), index().on(table.userId)]
);

/** Keys of people for services they pay for. Encrypted, see secrets.ts. */
export const apiKeys = pgTable(
	'api_keys',
	{
		userId: uuid()
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		/** "elevenlabs" or "azure". */
		provider: text().notNull(),
		sealed: bytes().notNull(),
		createdAt: createdAt()
	},
	(table) => [primaryKey({ columns: [table.userId, table.provider] })]
);

/** How somebody wants to use the voices of ElevenLabs. Stays when the key goes. */
export const naturalVoices = pgTable('natural_voices', {
	userId: uuid()
		.primaryKey()
		.references(() => users.id, { onDelete: 'cascade' }),
	quality: quality().notNull().default('best'),
	/** By language, as chosen by them or by the app. */
	casts: jsonb().$type<Record<string, Cast>>().notNull().default({}),
	/** In dollars a month, at list prices. */
	monthLimit: integer().notNull().default(2),
	/** Why it did not work the last time. */
	problem: text().$type<Problem>(),
	/** Whether they know about the problem. */
	isTold: boolean().notNull().default(true)
});

/** Who listens to how somebody says something. Stays when the key goes. */
export const pronunciation = pgTable('pronunciation', {
	userId: uuid()
		.primaryKey()
		.references(() => users.id, { onDelete: 'cascade' }),
	judge: judge().notNull().default('off'),
	/** Where the key for Azure belongs. */
	region: text().$type<AzureRegion>(),
	/** For Azure, in minutes a month. */
	monthLimit: integer().notNull().default(PRONUNCIATION_LIMIT),
	/** Why it did not work the last time. */
	problem: text().$type<PronunciationProblem>()
});

/** What somebody has bought with their key, by day. */
export const purchases = pgTable(
	'purchases',
	{
		userId: uuid()
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		day: date({ mode: 'string' }).notNull(),
		purpose: purpose().notNull(),
		model: text().notNull(),
		calls: integer().notNull().default(0),
		characters: integer().notNull().default(0),
		seconds: doublePrecision().notNull().default(0)
	},
	(table) => [primaryKey({ columns: [table.userId, table.day, table.purpose, table.model] })]
);

/** What Claude has answered, so that the same is not asked twice. See `answers.ts`. */
export const answers = pgTable(
	'answers',
	{
		/** Made of the question and everything else the answer depends on. */
		key: text().primaryKey(),
		courseId: uuid()
			.notNull()
			.references(() => courses.id, { onDelete: 'cascade' }),
		/** The text or the lesson it has something of, and goes with. */
		textId: uuid().references(() => texts.id, { onDelete: 'cascade' }),
		lessonId: uuid().references(() => lessons.id, { onDelete: 'cascade' }),
		answer: jsonb().notNull(),
		/** Right to about a day. */
		usedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
		/** For what does not stay true, such as something from the web. */
		expiresAt: timestamp({ withTimezone: true })
	},
	(table) => [
		index().on(table.usedAt),
		index().on(table.courseId),
		index().on(table.textId),
		index().on(table.lessonId)
	]
);
