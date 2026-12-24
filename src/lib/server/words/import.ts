// Brings in flashcards from Anki, with everything that was learned with them. The file waits in the
// database while the learner checks what is what in it.
import { and, count, eq, gt, inArray, sql } from 'drizzle-orm';
import { readApart } from '../anki/isolate.ts';
import type { AnkiCard, AnkiNoteType, AnkiPackage } from '../anki/types.ts';
import { db } from '../db.ts';
import type { Clock } from '../day.ts';
import { cards, imports, reviews, words } from '../schema.ts';
import { DIRECTIONS, TERM_MAX, type Direction } from '../../words.ts';
import { NOTE_TYPE } from './export.ts';
import { memoryOf } from './schedule.ts';
import {
	addWords,
	chunks,
	GUID_PREFIX,
	KNOWN_TAG,
	makeCards,
	setKnown,
	wordsOfNotes,
	type Course,
	type NewWord
} from './store.ts';

/** What a field of a note can be. */
export const ROLES = ['term', 'meaning', 'example', 'exampleMeaning', 'note'] as const;
export type Role = (typeof ROLES)[number];
/** The number of the field for each role; -1 for none. */
export type Mapping = Record<Role, number>;

/** Names people give to fields, the most telling first. The languages are put before them. */
const FIELD_NAMES: Record<Role, RegExp[]> = {
	term: [/^(word|term|vocab|expression|target|foreign)/i, /^full$/i, /^answer/i, /^front/i],
	meaning: [/^(meaning|translation|definition|gloss)/i, /^english$/i, /^back/i, /^(prompt|question)/i],
	example: [/^(example|sentence)s?$/i, /^(example|sentence|context|usage)/i],
	exampleMeaning: [/(example|sentence).*(meaning|translation|english|native)/i],
	note: [/^(note|remark|comment|hint|usage)/i, /^(why|grammar|explanation|extra)/i]
};

type Names = { learning: string[]; native: string[] };

export function guessFields(fields: string[], names: Names): Mapping {
	const mapping = { term: -1, meaning: -1, example: -1, exampleMeaning: -1, note: -1 };
	const take = (role: Role, isIt: (field: string) => boolean) => {
		if (mapping[role] >= 0) return;
		mapping[role] = fields.findIndex(
			(field, index) => !Object.values(mapping).includes(index) && isIt(field)
		);
	};
	const isNamed = (list: string[]) => (field: string) =>
		list.some((name) => field.toLowerCase().includes(name.toLowerCase()));
	take('term', isNamed(names.learning));
	take('meaning', isNamed(names.native));
	for (const role of ['exampleMeaning', 'term', 'meaning', 'example', 'note'] as const)
		for (const pattern of FIELD_NAMES[role]) take(role, (field) => pattern.test(field));
	return mapping;
}

/** Which way each template of a note type asks. Null for ones that ask something else. */
export function guessDirections({ fields, templates }: AnkiNoteType, { term, meaning }: Mapping) {
	const shows = (front: string, index: number) => {
		// {{Word}}, {{text:Word}}, but not {{#Word}} or {{tts es_ES:Word}}
		const names = [...front.matchAll(/\{\{([^{}#^/]+)\}\}/g)].map(([, tag = '']) =>
			(tag.split(':').at(-1) ?? '').trim()
		);
		return index >= 0 && names.includes(fields[index] ?? '');
	};
	const guessed = templates.map(({ front }): Direction | null => {
		const [hasTerm, hasMeaning] = [shows(front, term), shows(front, meaning)];
		return hasTerm === hasMeaning ? null : hasTerm ? 'recognise' : 'produce';
	});
	return guessed.some(Boolean) ? guessed : guessed.map((_, index) => DIRECTIONS[index] ?? null);
}

export async function saveImport(courseId: string, name: string, file: Uint8Array) {
	const { summary, content } = await readApart(file);
	const values = {
		name: name.slice(0, 200).toWellFormed(),
		summary,
		// It is JSON already, and can be long.
		content: sql`${content}::text::jsonb`,
		createdAt: new Date()
	};
	await db
		.insert(imports)
		.values({ courseId, ...values })
		.onConflictDoUpdate({ target: imports.courseId, set: values });
}

export const dropImport = (courseId: string) =>
	db.delete(imports).where(eq(imports.courseId, courseId));

const NOTHING: Mapping = { term: -1, meaning: -1, example: -1, exampleMeaning: -1, note: -1 };

/** What is in the file that waits, for the page that asks about it. Null if there is none. */
export async function describeImport(courseId: string, names: Names) {
	const [saved] = await db
		.select({ name: imports.name, summary: imports.summary })
		.from(imports)
		.where(eq(imports.courseId, courseId));
	if (!saved) return null;
	return {
		...saved.summary,
		name: saved.name,
		noteTypes: saved.summary.noteTypes.map((type) => ({
			...type,
			// A text with gaps has no word and meaning to it.
			mapping: type.cloze ? NOTHING : guessFields(type.fields.map(({ name }) => name), names)
		}))
	};
}

export type ImportOptions = {
	/** By the id of the note type. Ones without a word are left out. */
	mappings: Record<string, Mapping>;
	/** Empty for all of them. */
	decks: string[];
	progress: boolean;
};

const date = (value: Date | string | null) => (value === null ? null : new Date(value));
const latest = (card: AnkiCard) => date(card.lastReview)?.getTime() ?? 0;

type Imported = { added: number; merged: number; skipped: number } | null;
const running = new Map<string, Promise<Imported>>();

/**
 * Adds what waits to the vocabulary. Returns null if nothing does. A second click waits for the
 * same import.
 */
export function importWords(course: Course, options: ImportOptions, clock: Clock) {
	const { courseId } = course;
	const already = running.get(courseId);
	if (already) return already;
	const started = runImport(course, options, clock).finally(() => running.delete(courseId));
	running.set(courseId, started);
	return started;
}

async function runImport(
	course: Course,
	{ mappings, decks, progress }: ImportOptions,
	clock: Clock
): Promise<Imported> {
	const [saved] = await db
		.select({ content: imports.content })
		.from(imports)
		.where(eq(imports.courseId, course.courseId));
	if (!saved) return null;
	const { found, skipped } = pick(saved.content, mappings, decks);
	// A note belongs to its word, even if the text of one of them was changed since.
	const own = await wordsOfNotes(course.courseId);
	const others = found.filter(({ guid }) => !own.has(guid));
	const added = await addWords(course, others.map(({ word }) => word));
	const places = new Map(others.map(({ guid }, index) => [guid, added[index]]));

	const placed = found.flatMap((one) => {
		const place = places.get(one.guid);
		const id = own.get(one.guid) ?? place?.id;
		return id ? [{ ...one, id, isNew: Boolean(place?.isNew) }] : [];
	});
	await complete(course.courseId, placed);
	if (progress) await mergeCards(course.courseId, placed, clock);
	else {
		const known = await knownOf(course.courseId);
		for (const direction of DIRECTIONS)
			await makeCards(
				course.courseId,
				placed.filter(({ cards }) => cards.has(direction)).map(({ id }) => id),
				[direction]
			);
		await setKnown(course.courseId, known, true);
	}
	await dropImport(course.courseId);
	const isNew = new Set(placed.filter((one) => one.isNew).map(({ id }) => id)).size;
	return { added: isNew, merged: placed.length - isNew, skipped: skipped + found.length - placed.length };
}

const knownOf = async (courseId: string) =>
	(
		await db
			.select({ id: words.id })
			.from(words)
			.where(and(eq(words.courseId, courseId), words.known))
	).map(({ id }) => id);

type Found = {
	word: NewWord;
	guid: string;
	deck: string;
	cards: Map<Direction, AnkiCard>;
};

/** Without what Anki itself adds. */
const topicIn = (tags: string[]) =>
	(tags.find((tag) => ![KNOWN_TAG, 'leech', 'marked'].includes(tag)) ?? '').replaceAll('_', ' ');

function pick({ noteTypes, notes }: AnkiPackage, mappings: Record<string, Mapping>, decks: string[]) {
	const types = new Map(
		noteTypes.flatMap((type) => {
			const mapping = mappings[type.id];
			return mapping && mapping.term >= 0
				? [[type.id, { mapping, directions: guessDirections(type, mapping) }] as const]
				: [];
		})
	);
	const wanted = new Set(decks);
	const found: Found[] = [];
	let skipped = 0;
	// What was uploaded before this could be read has no tags.
	for (const { guid, noteType, fields, tags = [], cards: all } of notes) {
		const type = types.get(noteType);
		const deck = all[0]?.deck ?? '';
		if (!type || (wanted.size && !all.some((card) => wanted.has(card.deck)))) continue;
		const read = (role: Role) => fields[type.mapping[role]] ?? '';
		// The first line; the others usually have the pronunciation or a comment.
		const term = read('term').trim().split('\n')[0] ?? '';
		if (!term || term.length > TERM_MAX) {
			skipped++;
			continue;
		}
		// Words that came from Anki keep the name of their note.
		const isOurs = guid.startsWith(GUID_PREFIX) || noteType === String(NOTE_TYPE);
		const isKnown = tags.includes(KNOWN_TAG) && all.every(({ suspended }) => suspended);
		const isUnasked = isKnown && all.every(({ state }) => state === 'new');
		const cards = new Map<Direction, AnkiCard>();
		for (const card of isUnasked ? [] : all) {
			const direction = type.directions[card.ord];
			if (!direction) continue;
			const same = cards.get(direction);
			if (!same || latest(card) > latest(same))
				// They only slept because the word is known.
				cards.set(direction, isKnown ? { ...card, suspended: false } : card);
		}
		found.push({
			guid,
			deck,
			cards,
			word: {
				term,
				meaning: read('meaning'),
				example: read('example'),
				exampleMeaning: read('exampleMeaning'),
				note: read('note'),
				topic: isOurs ? topicIn(tags) : (deck.split('::').at(-1) ?? ''),
				known: isKnown,
				draft: isOurs && !read('meaning'),
				ankiGuid: guid,
				ankiDeck: deck || undefined
			}
		});
	}
	return { found, skipped };
}

/** Fills in what words that were there already did not have, and notes where they are in Anki. */
async function complete(courseId: string, placed: (Found & { id: string; isNew: boolean })[]) {
	const old = new Map(placed.filter(({ isNew }) => !isNew).map((one) => [one.id, one]));
	for (const part of chunks([...old.keys()])) {
		const rows = await db
			.select()
			.from(words)
			.where(and(eq(words.courseId, courseId), inArray(words.id, part)));
		await db.transaction(async (tx) => {
			for (const row of rows) {
				const one = old.get(row.id);
				if (!one) continue;
				const { meaning = '', example = '', exampleMeaning = '', note = '' } = one.word;
				const short = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, 500).toWellFormed();
				const change = {
					...(!row.meaning && meaning && { meaning: short(meaning), draft: false }),
					...(!row.example &&
						example && { example: short(example), exampleMeaning: short(exampleMeaning) }),
					...(!row.note && note && { note: short(note) }),
					...(!row.ankiGuid && !one.guid.startsWith(GUID_PREFIX) && { ankiGuid: one.guid }),
					...(!row.ankiDeck && one.deck && { ankiDeck: one.deck })
				};
				if (Object.keys(change).length) await tx.update(words).set(change).where(eq(words.id, row.id));
			}
		});
	}
}

/** Reviews of a card that are kept when more come in from Anki. */
const REVIEWS_KEPT = 1000;
/** Of a whole course. A lifetime of learning is less. */
const REVIEWS_MAX = 1_000_000;

/** Of the card here and the one in Anki, the one answered last goes on. Reviews come together. */
async function mergeCards(courseId: string, placed: (Found & { id: string })[], clock: Clock) {
	const incoming = new Map<string, { wordId: string; direction: Direction; card: AnkiCard }>();
	for (const { id: wordId, cards } of placed)
		for (const [direction, card] of cards) {
			const same = incoming.get(wordId + direction);
			if (!same || latest(card) > latest(same.card))
				incoming.set(wordId + direction, { wordId, direction, card });
		}

	for (const part of chunks([...incoming.values()], 500))
		await db.transaction(async (tx) => {
			const [{ past } = { past: 0 }] = await tx
				.select({ past: count() })
				.from(reviews)
				.innerJoin(cards, eq(cards.id, reviews.cardId))
				.innerJoin(words, eq(words.id, cards.wordId))
				.where(eq(words.courseId, courseId));
			const there = await tx
				.select()
				.from(cards)
				.where(inArray(cards.wordId, [...new Set(part.map(({ wordId }) => wordId))]))
				.for('update');
			const find = (wordId: string, direction: Direction) =>
				there.find((card) => card.wordId === wordId && card.direction === direction);
			const fresh = part.filter(({ wordId, direction }) => !find(wordId, direction));
			if (fresh.length)
				there.push(
					...(await tx
						.insert(cards)
						.values(fresh.map((one) => ({ ...one, ...scheduleOf(one.card, clock) })))
						.returning())
				);
			const history: (typeof reviews.$inferInsert)[] = [];
			for (const one of part) {
				const mine = find(one.wordId, one.direction);
				if (!mine) continue;
				if (latest(one.card) > (mine.lastReview?.getTime() ?? 0))
					await tx.update(cards).set(scheduleOf(one.card, clock)).where(eq(cards.id, mine.id));
				for (const { at, rating, state, interval, took } of one.card.reviews)
					history.push({ cardId: mine.id, at: new Date(at), rating, state, interval, took });
			}
			if (!history.length || past > REVIEWS_MAX) return;
			for (const some of chunks(history, 5000))
				await tx.insert(reviews).values(some).onConflictDoNothing();
			const ranked = tx
				.select({
					id: reviews.id,
					place: sql<number>`row_number() over (partition by ${reviews.cardId} order by ${reviews.at} desc)`.as('place')
				})
				.from(reviews)
				.where(inArray(reviews.cardId, [...new Set(history.map(({ cardId }) => cardId))]))
				.as('ranked');
			await tx
				.delete(reviews)
				.where(
					inArray(
						reviews.id,
						tx.select({ id: ranked.id }).from(ranked).where(gt(ranked.place, REVIEWS_KEPT))
					)
				);
		});
}

function scheduleOf(card: AnkiCard, clock: Clock) {
	const { state, interval, reps, lapses, suspended } = card;
	const past = card.reviews.map((review) => ({ ...review, at: new Date(review.at) }));
	const memory =
		state === 'new'
			? { stability: null, difficulty: null }
			: card.stability && card.difficulty
				? { stability: card.stability, difficulty: card.difficulty }
				: memoryOf(card, past, clock);
	return {
		...{ state, interval, reps, lapses, suspended, ...memory },
		step: card.step,
		due: date(card.due) ?? clock.now,
		// Without it, the time that has passed would not count.
		lastReview:
			date(card.lastReview) ?? (state === 'new' ? null : (past.at(-1)?.at ?? clock.now))
	};
}
