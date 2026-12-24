// The vocabulary of a course. Every way a word gets in goes through addWords(), which is what
// keeps duplicates out.
import { and, count, desc, eq, inArray, max, or, sql } from 'drizzle-orm';
import { db } from '../db.ts';
import { cards, courses, reviews, wordLinks, words, type WordDraft } from '../schema.ts';
import {
	HARD_AFTER,
	levelOf,
	TERM_MAX,
	TEXT_MAX,
	TOPIC_MAX,
	type Direction,
	type LinkKind,
	type ListedCard,
	type ListedWord,
	type WordLevel
} from '../../words.ts';
import { beginsLike, formOf, isSameWord, looksLike, wordKey, type WordKey } from './keys.ts';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const isId = (id: string) => UUID.test(id);

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type Word = typeof words.$inferSelect;
export type Card = typeof cards.$inferSelect;
export type Course = { courseId: string; learning: { code: string } };

/** How many of their topics Claude is told. */
export const TOPICS_SHOWN = 40;

/** Enough for anyone, and few enough to look through in memory. */
export const WORDS_MAX = 20_000;

// Cutting may split an emoji in two, and Postgres does not take half of one.
const line = (text: string, length: number) =>
	text.replace(/\s+/g, ' ').trim().slice(0, length).toWellFormed();

/** What Claude, Anki or the learner wrote, made fit for the database. */
export function cleanDraft(draft: Partial<WordDraft> & { term: string }): WordDraft {
	return {
		term: line(draft.term, TERM_MAX),
		meaning: line(draft.meaning ?? '', TEXT_MAX),
		kind: draft.kind ?? 'other',
		topic: line(draft.topic ?? '', TOPIC_MAX),
		example: line(draft.example ?? '', TEXT_MAX),
		exampleMeaning: line(draft.exampleMeaning ?? '', TEXT_MAX),
		note: line(draft.note ?? '', TEXT_MAX),
		related: draft.related ?? []
	};
}

export type NewWord = Partial<WordDraft> & {
	term: string;
	known?: boolean;
	draft?: boolean;
	context?: string;
	lessonId?: string;
	textId?: string;
	ankiGuid?: string;
	ankiDeck?: string;
};

/** Finds words by any of their spellings, and by other forms they were saved as. */
export class WordIndex<T extends WordKey> {
	#byKey = new Map<string, T[]>();
	#byForm = new Map<string, T>();
	constructor(entries: T[] = []) {
		for (const entry of entries) this.add(entry);
	}
	add(entry: T) {
		const same = this.#byKey.get(entry.key);
		if (same) same.push(entry);
		else this.#byKey.set(entry.key, [entry]);
		for (const form of entry.forms ?? []) this.#byForm.set(form, entry);
	}
	find(key: WordKey): T | undefined {
		const candidates = this.#byKey.get(key.key) ?? [];
		const same = candidates.filter((entry) => isSameWord(entry, key));
		const found =
			same.find(({ article }) => article === key.article) ??
			same[0] ??
			this.#byForm.get(formOf(key));
		if (found) return found;
		// One verb of the pair is there already.
		for (const form of key.forms ?? []) {
			const one = this.find({ key: form, article: '', kind: key.kind });
			if (one) return one;
		}
	}
}

/** Changes to the vocabulary of one course happen one after another, or two could add one word. */
const changing = <T>(courseId: string, change: (tx: Transaction) => Promise<T>) =>
	db.transaction(async (tx) => {
		await tx.select({ id: courses.id }).from(courses).where(eq(courses.id, courseId)).for('update');
		return change(tx);
	});

const keysOf = (tx: Transaction | typeof db, courseId: string) =>
	tx
		.select({
			...{ id: words.id, key: words.key, article: words.article },
			...{ kind: words.kind, forms: words.forms }
		})
		.from(words)
		.where(eq(words.courseId, courseId));

/** Postgres takes a limited number of values in a query. */
export function* chunks<T>(items: T[], size = 1000) {
	for (let start = 0; start < items.length; start += size) yield items.slice(start, start + size);
}

type Entry = WordKey & { id: string };

/** Everything the course has, to see what is new to it. */
export const indexWords = async (courseId: string) =>
	new WordIndex<WordKey>(await keysOf(db, courseId));
type Added = { id: string; isNew: boolean } | null;

/**
 * Saves the words that are not there yet, with flashcards in the given directions unless they are
 * known. Returns, for each of `drafts`, the word it is now, or null if there is no word in it or no
 * room for it.
 */
export const addWords = (
	{ courseId, learning }: Course,
	drafts: NewWord[],
	directions: readonly Direction[] = []
) =>
	changing(courseId, async (tx) => {
		const saved: Entry[] = await keysOf(tx, courseId);
		const index = new WordIndex<WordKey & { id?: string }>(saved);
		const values: (typeof words.$inferInsert)[] = [];
		const entries = drafts.map((draft) => {
			const { related: _, ...text } = cleanDraft(draft);
			const key = { ...wordKey(text.term, learning.code), kind: text.kind };
			if (!key.key) return null;
			const same = index.find(key);
			if (same) return { entry: same, isNew: false };
			if (saved.length + values.length >= WORDS_MAX) return null;
			const entry: WordKey & { id?: string } = key;
			index.add(entry);
			const { known, draft: unfinished, lessonId, textId, ankiGuid, ankiDeck } = draft;
			const context = line(draft.context ?? '', TEXT_MAX);
			const source = { context, lessonId, textId, ankiGuid, ankiDeck };
			const origin = { known, draft: unfinished, ...source };
			values.push({ ...text, ...key, ...origin, courseId });
			return { entry, isNew: true };
		});
		const added: Entry[] = [];
		for (const part of chunks(values))
			added.push(
				...(await tx
					.insert(words)
					.values(part)
					.returning({
						...{ id: words.id, key: words.key },
						...{ article: words.article, kind: words.kind, forms: words.forms }
					}))
			);
		const toLearn = await tx
			.select({ id: words.id })
			.from(words)
			.where(and(inArray(words.id, added.map(({ id }) => id)), eq(words.known, false)));
		const made = toLearn.flatMap(({ id }) =>
			directions.map((direction) => ({ wordId: id, direction }))
		);
		for (const part of chunks(made)) await tx.insert(cards).values(part);
		for (const { id, ...key } of added) {
			const entry = index.find(key);
			if (entry) entry.id = id;
		}
		const results = entries.map((found): Added =>
			found?.entry.id ? { id: found.entry.id, isNew: found.isNew } : null
		);
		await link(tx, learning.code, [...saved, ...added], added, [
			...drafts.flatMap(({ related = [] }, position) => {
				const id = results[position]?.id;
				return id ? related.map((other) => ({ id, ...other })) : [];
			})
		]);
		return results;
	});

const LINKS_MAX = 6;

/** Everything that is left of a word when one letter is dropped, and the word itself. */
const spellingsNear = (key: string) => {
	const letters = [...key.normalize('NFD').replace(/\p{M}/gu, '')];
	return [letters.join(''), ...letters.map((_, index) => letters.toSpliced(index, 1).join(''))];
};

/** Longer texts are not taken for each other. */
const LOOKALIKE_MAX = 30;
/** How many words with the same near spelling are compared; a word links to a few at most. */
const NEAR_MAX = 20;

/** Finds the words that may look like another one, without comparing all with all. */
function lookalikes(all: Entry[], asked: number): (entry: Entry) => Iterable<Entry> {
	const short = all.filter(({ key }) => key.length <= LOOKALIKE_MAX);
	if (asked <= 5)
		return ({ key }) => short.filter((other) => Math.abs(other.key.length - key.length) <= 1);
	const near = new Map<string, Entry[]>();
	for (const entry of short)
		for (const spelling of new Set(spellingsNear(entry.key))) {
			const same = near.get(spelling);
			if (!same) near.set(spelling, [entry]);
			else if (same.length < NEAR_MAX) same.push(entry);
		}
	return ({ key }) =>
		key.length <= LOOKALIKE_MAX
			? new Set(spellingsNear(key).flatMap((spelling) => near.get(spelling) ?? []))
			: [];
}

/** Links the words Claude named as related, and the new ones with words that look like them. */
async function link(
	tx: Transaction,
	language: string,
	all: Entry[],
	fresh: Entry[],
	related: { id: string; term: string; how: LinkKind }[]
) {
	const index = new WordIndex(all);
	const pairs = new Map<string, typeof wordLinks.$inferInsert>();
	const counts = new Map<string, number>();
	const add = (one: string, other: string, how: LinkKind) => {
		const [wordId, otherId] = one < other ? [one, other] : [other, one];
		if (one === other || pairs.has(wordId + otherId)) return;
		if ([one, other].some((id) => (counts.get(id) ?? 0) >= LINKS_MAX)) return;
		pairs.set(wordId + otherId, { wordId, otherId, how });
		for (const id of [one, other]) counts.set(id, (counts.get(id) ?? 0) + 1);
	};
	for (const { id, term, how } of related) {
		const other = index.find(wordKey(term, language));
		if (other) add(id, other.id, how);
	}

	const candidates = lookalikes(all, fresh.length);
	for (const entry of fresh)
		for (const other of candidates(entry)) {
			if ((counts.get(entry.id) ?? 0) >= LINKS_MAX) break;
			if (looksLike(entry, other)) add(entry.id, other.id, 'confusable');
		}

	// The others may have links from before.
	const before = await countLinks(tx, [...counts.keys()]);
	const values = [...pairs.values()].filter(({ wordId, otherId }) => {
		const both = [wordId, otherId];
		if (both.some((id) => (before.get(id) ?? 0) >= LINKS_MAX)) return false;
		for (const id of both) before.set(id, (before.get(id) ?? 0) + 1);
		return true;
	});
	for (const part of chunks(values)) await tx.insert(wordLinks).values(part).onConflictDoNothing();
}

async function countLinks(tx: Transaction, ids: string[]) {
	const counts = new Map<string, number>();
	for (const part of chunks(ids))
		for (const side of [wordLinks.wordId, wordLinks.otherId])
			for (const { id, links } of await tx
				.select({ id: side, links: count() })
				.from(wordLinks)
				.where(inArray(side, part))
				.groupBy(side))
				counts.set(id, (counts.get(id) ?? 0) + links);
	return counts;
}

/**
 * Replaces a word that was saved as it was found with the finished one. If that turns out to be a
 * word that is already there, the two become one. Returns the id it has now, or null if nothing
 * was done: the learner has written or deleted the word in the meantime, or there is none in it.
 */
export const completeWord = ({ courseId, learning }: Course, id: string, draft: WordDraft) =>
	changing(courseId, async (tx) => {
		const { related, ...text } = cleanDraft(draft);
		const [now] = await tx
			.select({ term: words.term, meaning: words.meaning })
			.from(words)
			.where(and(eq(words.id, id), eq(words.courseId, courseId), words.draft))
			.for('update');
		// Whoever writes down both the word and its meaning wants them like that.
		if (now?.meaning) Object.assign(text, now);
		const key = { ...wordKey(text.term, learning.code), kind: text.kind };
		const all: Entry[] = await keysOf(tx, courseId);
		const found = all.find((entry) => entry.id === id);
		if (!key.key || !found || !now) return null;
		// Another word may have been joined with it while it waited.
		const before = found.key === key.key ? [] : [formOf(found)];
		const forms = [...new Set([...(found.forms ?? []), ...before, ...(key.forms ?? [])])];
		const same = new WordIndex(all.filter((entry) => entry.id !== id)).find(key);
		const done = { draft: false, context: '', updatedAt: new Date() };
		if (same) {
			await tx.update(words).set({ forms }).where(eq(words.id, id));
			await merge(tx, same.id, id);
			return same.id;
		}
		await tx
			.update(words)
			.set({ ...text, ...key, ...done, forms })
			.where(eq(words.id, id));
		const entry = { id, ...key };
		await link(
			tx,
			learning.code,
			[...all.filter((other) => other.id !== id), entry],
			[entry],
			related.map((other) => ({ id, ...other }))
		);
		return id;
	});

/** Tells notes in Anki that were made here from others. */
export const GUID_PREFIX = 'tonguetied:';
/** Tells that somebody knows a word, for when it comes back. Anki itself has nothing like it. */
export const KNOWN_TAG = 'tonguetied::known';
const guidOf = (id: string) => GUID_PREFIX + id;

/** The words that these notes in Anki belong to, whatever has become of either text since. */
export async function wordsOfNotes(courseId: string) {
	const rows = await db
		.select({ id: words.id, guid: words.ankiGuid, aliases: words.ankiAliases })
		.from(words)
		.where(eq(words.courseId, courseId));
	return new Map(
		rows.flatMap(({ id, guid, aliases }) =>
			[...aliases, ...(guid ? [guid] : []), guidOf(id)].map((name) => [name, id] as const)
		)
	);
}

/** Moves everything one word has to another and deletes it. */
async function merge(tx: Transaction, keptId: string, droppedId: string) {
	const both = await tx.select().from(words).where(inArray(words.id, [keptId, droppedId]));
	const kept = both.find(({ id }) => id === keptId);
	const dropped = both.find(({ id }) => id === droppedId);
	if (!kept || !dropped) return;

	const theirCards = await tx.select().from(cards).where(inArray(cards.wordId, [keptId, droppedId]));
	for (const card of theirCards.filter(({ wordId }) => wordId === droppedId)) {
		const same = theirCards.find(
			({ wordId, direction }) => wordId === keptId && direction === card.direction
		);
		// Of two cards for the same thing, the one with more behind it goes on.
		if (same && same.reps >= card.reps) continue;
		if (same) await tx.delete(cards).where(eq(cards.id, same.id));
		await tx.update(cards).set({ wordId: keptId }).where(eq(cards.id, card.id));
	}

	const links = await tx
		.select()
		.from(wordLinks)
		.where(or(eq(wordLinks.wordId, droppedId), eq(wordLinks.otherId, droppedId)));
	for (const { wordId, otherId, how } of links) {
		const other = wordId === droppedId ? otherId : wordId;
		if (other === keptId) continue;
		const [first, second] = [keptId, other].sort() as [string, string];
		await tx
			.insert(wordLinks)
			.values({ wordId: first, otherId: second, how })
			.onConflictDoNothing();
	}

	const missing = (name: 'meaning' | 'topic' | 'example' | 'exampleMeaning' | 'note') =>
		kept[name] ? {} : { [name]: dropped[name] };
	await tx
		.update(words)
		.set({
			...missing('meaning'),
			...missing('topic'),
			...(!kept.example && missing('exampleMeaning')),
			...missing('example'),
			...missing('note'),
			forms: [
				...new Set([
					...kept.forms,
					...dropped.forms,
					...(dropped.key === kept.key ? [] : [dropped.key, formOf(dropped)])
				])
			],
			known: kept.known || dropped.known,
			draft: kept.draft && dropped.draft,
			ankiGuid: kept.ankiGuid ?? dropped.ankiGuid,
			ankiAliases: [
				...kept.ankiAliases,
				...dropped.ankiAliases,
				guidOf(dropped.id),
				...(dropped.ankiGuid ? [dropped.ankiGuid] : [])
			],
			updatedAt: new Date(),
			ankiDeck: kept.ankiDeck ?? dropped.ankiDeck
		})
		.where(eq(words.id, keptId));
	await tx.delete(words).where(eq(words.id, droppedId));
}

/** Makes one word of two; `keptId` is the one whose text stays. */
export const mergeWords = (courseId: string, keptId: string, droppedId: string) =>
	changing(courseId, async (tx) => {
		if (keptId === droppedId || (await ownWords(tx, courseId, [keptId, droppedId])).length < 2) return;
		await merge(tx, keptId, droppedId);
	});

const ownWords = async (tx: Transaction, courseId: string, ids: string[]) => {
	const wanted = ids.filter(isId);
	const own: string[] = [];
	for (const part of chunks(wanted))
		own.push(
			...(
				await tx
					.select({ id: words.id })
					.from(words)
					.where(and(eq(words.courseId, courseId), inArray(words.id, part)))
			).map(({ id }) => id)
		);
	return own;
};

/** Does something to those of the words that belong to the course. Returns how many there were. */
const change = (
	courseId: string,
	ids: string[],
	work: (tx: Transaction, own: string[]) => Promise<unknown>
) =>
	db.transaction(async (tx) => {
		const own = await ownWords(tx, courseId, [...new Set(ids)]);
		for (const part of chunks(own)) await work(tx, part);
		return own.length;
	});

/** Makes the flashcards that are missing. Whoever wants them does not know the word. */
export const makeCards = (courseId: string, ids: string[], directions: readonly Direction[]) =>
	change(courseId, ids, async (tx, own) => {
		// In the order of the words, because new cards are asked in it.
		const values = own.toSorted().flatMap((wordId) =>
			directions.map((direction) => ({ wordId, direction }))
		);
		const made = await tx
			.insert(cards)
			.values(values)
			.onConflictDoNothing()
			.returning({ wordId: cards.wordId });
		await tx
			.update(words)
			.set({ known: false })
			.where(and(inArray(words.id, own), eq(words.known, true)));
		// Something new for Anki.
		if (made.length)
			await tx
				.update(words)
				.set({ updatedAt: new Date() })
				.where(inArray(words.id, [...new Set(made.map(({ wordId }) => wordId))]));
	});

export const setKnown = (courseId: string, ids: string[], known: boolean) =>
	change(courseId, ids, (tx, own) =>
		tx.update(words).set({ known }).where(inArray(words.id, own))
	);

/** They do not know them, after all. A word that has no flashcards yet gets some. */
export const learn = (courseId: string, ids: string[], directions: readonly Direction[]) =>
	change(courseId, ids, async (tx, own) => {
		await tx.update(words).set({ known: false }).where(inArray(words.id, own));
		const asked = await tx
			.select({ id: cards.wordId })
			.from(cards)
			.where(inArray(cards.wordId, own));
		const missing = own.filter((word) => !asked.some(({ id }) => id === word)).toSorted();
		const values = missing.flatMap((wordId) =>
			directions.map((direction) => ({ wordId, direction }))
		);
		if (!values.length) return;
		await tx.insert(cards).values(values).onConflictDoNothing();
		// Something new for Anki.
		await tx.update(words).set({ updatedAt: new Date() }).where(inArray(words.id, missing));
	});

export const setSuspended = (courseId: string, ids: string[], suspended: boolean) =>
	change(courseId, ids, (tx, own) =>
		tx.update(cards).set({ suspended }).where(inArray(cards.wordId, own))
	);

/** Starts learning from the beginning. What was answered so far stays in the history. */
export const resetCards = (courseId: string, ids: string[]) =>
	change(courseId, ids, (tx, own) =>
		tx
			.update(cards)
			.set({
				state: 'new',
				due: new Date(),
				interval: 0,
				stability: null,
				difficulty: null,
				step: 0,
				reps: 0,
				lapses: 0,
				lastReview: null
			})
			.where(inArray(cards.wordId, own))
	);

export const deleteWords = (courseId: string, ids: string[]) =>
	change(courseId, ids, (tx, own) => tx.delete(words).where(inArray(words.id, own)));

export const setTopic = (courseId: string, ids: string[], topic: string) =>
	change(courseId, ids, (tx, own) =>
		tx
			.update(words)
			.set({ topic: line(topic, TOPIC_MAX), updatedAt: new Date() })
			.where(inArray(words.id, own))
	);

export type WordText = Omit<WordDraft, 'related'>;

/**
 * Changes the text of a word; there has to be one in it. Returns the word that already has this
 * term, if there is one.
 */
export const editWord = ({ courseId, learning }: Course, id: string, text: WordText) =>
	changing(courseId, async (tx) => {
		if (!isId(id)) return null;
		const { related: _, ...clean } = cleanDraft(text);
		const key = { ...wordKey(clean.term, learning.code), kind: clean.kind };
		const all = await keysOf(tx, courseId);
		const same = new WordIndex(all.filter((entry) => entry.id !== id)).find(key);
		if (same) return same.id;
		const before = all.find((entry) => entry.id === id)?.forms ?? [];
		const forms = [...new Set([...before, ...(key.forms ?? [])])];
		await tx
			.update(words)
			.set({ ...clean, ...key, forms, draft: false, updatedAt: new Date() })
			.where(and(eq(words.id, id), eq(words.courseId, courseId)));
		return null;
	});

export async function hasWords(courseId: string) {
	const some = await db
		.select({ id: words.id })
		.from(words)
		.where(eq(words.courseId, courseId))
		.limit(1);
	return some.length > 0;
}

/** The whole vocabulary, for the list. */
export async function listWords(courseId: string): Promise<ListedWord[]> {
	const [rows, theirCards] = await Promise.all([
		db
			.select({
				id: words.id,
				term: words.term,
				key: words.key,
				meaning: words.meaning,
				kind: words.kind,
				topic: words.topic,
				known: words.known,
				draft: words.draft,
				ankiDeck: words.ankiDeck,
				createdAt: words.createdAt
			})
			.from(words)
			.where(eq(words.courseId, courseId)),
		db
			.select({
				wordId: cards.wordId,
				direction: cards.direction,
				state: cards.state,
				interval: cards.interval,
				lapses: cards.lapses,
				suspended: cards.suspended,
				due: cards.due
			})
			.from(cards)
			.innerJoin(words, eq(words.id, cards.wordId))
			.where(eq(words.courseId, courseId))
	]);
	const byWord = new Map<string, (ListedCard & { due: Date })[]>();
	for (const { wordId, ...card } of theirCards) {
		const same = byWord.get(wordId);
		if (same) same.push(card);
		else byWord.set(wordId, [card]);
	}
	return rows.map(({ known, ...word }) => {
		const own = byWord.get(word.id) ?? [];
		const waiting = known ? [] : own.filter((card) => !card.suspended && card.state !== 'new');
		return {
			...word,
			level: levelOf(known, own),
			hard: !known && own.some(({ lapses }) => lapses >= HARD_AFTER),
			suspended: own.length > 0 && own.every(({ suspended }) => suspended),
			due: waiting.length ? new Date(Math.min(...waiting.map(({ due }) => due.getTime()))) : null
		};
	});
}

/** One word with everything there is to know about it. Null if it is not in the course. */
export async function findWord(courseId: string, id: string) {
	if (!isId(id)) return null;
	const [word] = await db
		.select()
		.from(words)
		.where(and(eq(words.id, id), eq(words.courseId, courseId)));
	if (!word) return null;
	const [theirCards, history, links] = await Promise.all([
		db.select().from(cards).where(eq(cards.wordId, id)).orderBy(cards.direction),
		db
			.select({
				at: reviews.at,
				rating: reviews.rating,
				direction: cards.direction,
				interval: reviews.interval
			})
			.from(reviews)
			.innerJoin(cards, eq(cards.id, reviews.cardId))
			.where(eq(cards.wordId, id))
			.orderBy(desc(reviews.at))
			.limit(50),
		linksOf([id])
	]);
	return { word, cards: theirCards, history, links };
}

/** Words linked with the given ones, each with the word it belongs to. */
export async function linksOf(ids: string[]) {
	if (!ids.length) return [];
	const rows = await db
		.select({
			from: wordLinks.wordId,
			to: wordLinks.otherId,
			how: wordLinks.how,
			id: words.id,
			term: words.term,
			meaning: words.meaning
		})
		.from(wordLinks)
		.innerJoin(
			words,
			or(
				and(eq(words.id, wordLinks.otherId), inArray(wordLinks.wordId, ids)),
				and(eq(words.id, wordLinks.wordId), inArray(wordLinks.otherId, ids))
			)
		);
	return rows.map(({ from, to, id, ...link }) => ({ of: id === from ? to : from, id, ...link }));
}

const longWords = (text: string) => text.toLowerCase().match(/[\p{L}\p{M}]{4,}/gu) ?? [];

/**
 * The words somebody has that are most likely to come up when they ask for new ones: about a topic of
 * a similar name, with a similar meaning, about the topics of those, and then the latest.
 */
export async function listKnown(courseId: string, asked: string, limit: number) {
	const all = await db
		.select({ term: words.term, meaning: words.meaning, topic: words.topic })
		.from(words)
		.where(eq(words.courseId, courseId))
		.orderBy(desc(words.id));
	const wanted = longWords(asked);
	const near = new Map<string, boolean>();
	const isNear = (word: string) => {
		const known = near.get(word);
		if (known !== undefined) return known;
		const found = wanted.some((one) => beginsLike({ key: one, article: '' }, { key: word, article: '' }));
		near.set(word, found);
		return found;
	};
	const isAbout = (text: string) => longWords(text).some(isNear);
	const similar = new Set(all.filter(({ term, meaning }) => isAbout(`${term} ${meaning}`)));
	const topics = new Set([...similar].map(({ topic }) => topic).filter(Boolean));
	const closeness = (word: (typeof all)[number]) =>
		isAbout(word.topic) ? 3 : similar.has(word) ? 2 : topics.has(word.topic) ? 1 : 0;
	const terms = all
		.map((word) => ({ term: word.term, close: closeness(word) }))
		.sort((a, b) => b.close - a.close)
		.slice(0, limit)
		.map(({ term }) => term);
	return { terms, isAll: terms.length === all.length };
}

/** Words that were saved as they were found and have to be completed, oldest first. */
export const listDrafts = (courseId: string, limit: number) =>
	db
		.select({
			id: words.id,
			term: words.term,
			meaning: words.meaning,
			context: words.context,
			textId: words.textId,
			lessonId: words.lessonId
		})
		.from(words)
		.where(and(eq(words.courseId, courseId), words.draft, eq(words.known, false)))
		.orderBy(words.id)
		.limit(limit);

/** Each of the meanings, and the longer words in them. */
const meaningsIn = (text: string) =>
	[
		...text.toLowerCase().split(/[,;/]/).map((one) => one.trim()),
		...(text.toLowerCase().match(/[\p{L}\p{M}]{4,}/gu) ?? [])
	].filter(Boolean);

/**
 * Words of the course that may be worth seeing next to the drafts: they look alike, begin alike,
 * mean something similar, or are about what was saved from the same place. The closest first.
 */
export async function listRelatives({ courseId, learning }: Course, drafts: string[], limit: number) {
	const all = await db
		.select({
			...{ id: words.id, term: words.term, key: words.key, article: words.article },
			...{ kind: words.kind, meaning: words.meaning, topic: words.topic },
			...{ lessonId: words.lessonId, textId: words.textId }
		})
		.from(words)
		.where(eq(words.courseId, courseId))
		.orderBy(desc(words.id));
	const own = all.filter(({ id }) => drafts.includes(id));
	const others = all.filter(({ id, topic, meaning }) => !drafts.includes(id) && (topic || meaning));
	const seen = own.map((word) => {
		const nearby = others.filter(
			({ lessonId, textId }) =>
				(word.lessonId && lessonId === word.lessonId) || (word.textId && textId === word.textId)
		);
		return {
			key: { ...wordKey(word.term, learning.code), kind: word.kind },
			meaning: new Set(meaningsIn(word.meaning)),
			topics: new Set(nearby.map(({ topic }) => topic).filter(Boolean))
		};
	});
	const closeness = (other: (typeof others)[number]) =>
		Math.max(
			0,
			...seen.map(({ key, meaning, topics }) =>
				looksLike(key, other)
					? 4
					: beginsLike(key, other)
						? 3
						: meaningsIn(other.meaning).some((one) => meaning.has(one))
							? 2
							: topics.has(other.topic)
								? 1
								: 0
			)
		);
	return others
		.map((other) => ({ term: other.term, close: closeness(other) }))
		.filter(({ close }) => close)
		.sort((a, b) => b.close - a.close)
		.slice(0, limit)
		.map(({ term }) => term);
}

/** Topics by how many words they have. */
export async function listTopics(courseId: string, limit?: number) {
	const query = db
		.select({ topic: words.topic })
		.from(words)
		.where(and(eq(words.courseId, courseId), sql`${words.topic} <> ''`))
		.groupBy(words.topic)
		.orderBy(desc(count()), words.topic);
	const rows = await (limit ? query.limit(limit) : query);
	return rows.map(({ topic }) => topic);
}

/** Decks in Anki that have words of the course, with how many and when they were last exported. */
export const listDecks = (courseId: string) =>
	db
		.select({
			name: sql<string>`${words.ankiDeck}`,
			words: count(),
			exportedAt: max(words.exportedAt)
		})
		.from(words)
		.where(and(eq(words.courseId, courseId), sql`${words.ankiDeck} is not null`))
		.groupBy(words.ankiDeck)
		.orderBy(words.ankiDeck);

/** The latest complete word, to show what a card design looks like. */
export async function exampleCard(courseId: string) {
	const [word] = await db
		.select({
			term: words.term,
			meaning: words.meaning,
			example: words.example,
			exampleMeaning: words.exampleMeaning,
			note: words.note
		})
		.from(words)
		.where(
			and(eq(words.courseId, courseId), sql`${words.meaning} <> '' and ${words.example} <> ''`)
		)
		.orderBy(desc(words.id))
		.limit(1);
	return word ?? null;
}

/** Which of these phrases are in the vocabulary already, in whatever form, and as which word. */
export async function findSaved({ courseId, learning }: Course, phrases: string[]) {
	const index = new WordIndex<Entry>(await keysOf(db, courseId));
	return new Map(
		[...new Set(phrases)].flatMap((phrase) => {
			const word = index.find(wordKey(phrase, learning.code));
			return word ? [[phrase, word.id] as const] : [];
		})
	);
}

/** How well each of these words is known. */
export async function levelsOf(ids: string[]) {
	const found = new Map<string, { known: boolean; cards: ListedCard[] }>();
	if (!ids.length) return new Map<string, WordLevel>();
	const rows = await db
		.select({ id: words.id, known: words.known, card: cards })
		.from(words)
		.leftJoin(cards, eq(cards.wordId, words.id))
		.where(inArray(words.id, ids));
	for (const { id, known, card } of rows) {
		const word = found.get(id) ?? { known, cards: [] };
		if (card) word.cards.push(card);
		found.set(id, word);
	}
	return new Map([...found].map(([id, { known, cards }]) => [id, levelOf(known, cards)]));
}
