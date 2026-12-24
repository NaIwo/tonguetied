import { CollectionFile, type Row } from './database.ts';
import { clean, toText } from './text.ts';
import type {
	AnkiCard,
	AnkiNote,
	AnkiNoteType,
	AnkiPackage,
	AnkiReview,
	CardState
} from './types.ts';
import { PackageError, unpackCollection } from './unpack.ts';

export { PackageError } from './unpack.ts';

const MAX_NOTES = 20_000;
const MAX_CARDS = 200_000;
const MAX_REVIEWS = 1_000_000;
/** Of note types, their fields, decks and settings. */
const MAX_OTHER = 50_000;

// What a stranger's file may have of everything else, so that no step takes too long.
/** Of a field with its HTML, before it is read. */
const HTML_MAX = 100_000;
/** Of a field as text; far more than a flashcard has room for. */
const TEXT_MAX = 5000;
const FIELDS_MAX = 100;
const TEMPLATE_MAX = 50_000;
/** Of names, also of decks inside decks. */
export const NAME_MAX = 200;
const JSON_MAX = 10_000_000;
/** The latest reviews say enough about a card: at least this many, at most twice as many. */
const REVIEWS_KEPT = 500;

/** Not longer than `max`, without half a character at the end. */
export const cut = (text: string, max: number) =>
	text.length > max ? text.slice(0, max).toWellFormed() : text;
const nameOf = (value: unknown) => cut(clean(cut(String(value), TEMPLATE_MAX)), NAME_MAX);
const templateOf = (value: unknown) => clean(cut(String(value), TEMPLATE_MAX));

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const STATES: CardState[] = ['new', 'learning', 'review', 'relearning'];

/**
 * Reads an .apkg or .colpkg of any version of Anki. The file can come from anyone: whatever is
 * wrong with it, the error is a PackageError.
 */
export function readPackage(file: Uint8Array): AnkiPackage {
	let collection: CollectionFile | undefined;
	try {
		collection = new CollectionFile(unpackCollection(file));
		return readCollection(collection);
	} catch (error) {
		throw error instanceof PackageError ? error : new PackageError('not-anki', error);
	} finally {
		collection?.close();
	}
}

function readCollection(collection: CollectionFile): AnkiPackage {
	const [col] = collection.table('col', 'crt, conf, models, decks', 1);
	if (!col) throw new PackageError('not-anki');
	// Since 2020 Anki keeps these in tables, before that as JSON in one row.
	const inTables = collection.has('notetypes');
	const noteTypes = inTables ? noteTypesOfTables(collection) : noteTypesOfJson(col);
	const decks = inTables ? decksOfTable(collection) : decksOfJson(col);
	const dateOfDay = calendar(number(col.crt), inTables ? configOfTable(collection) : json(col.conf));

	const notes = new Map<string, AnkiNote>();
	for (const row of collection.table('notes', `${id('id')}, guid, ${id('mid')}, flds, tags`, MAX_NOTES)) {
		const noteType = String(row.mid);
		if (!noteTypes.has(noteType)) continue;
		const fields = String(row.flds)
			.split('\x1f', FIELDS_MAX)
			.map((html) => cut(toText(cut(html, HTML_MAX)), TEXT_MAX));
		const tags = clean(cut(String(row.tags), TEXT_MAX)).split(' ').filter(Boolean);
		notes.set(String(row.id), { guid: nameOf(row.guid), noteType, fields, tags, cards: [] });
	}

	const reviews = readReviews(collection);
	const columns = `${id('id')}, ${id('nid')}, ${id('did')}, ${id('odid')},
		ord, type, queue, due, odue, ivl, factor, reps, lapses, left, data`;
	for (const row of collection.table('cards', columns, MAX_CARDS)) {
		const isFiltered = row.odid !== '0';
		const deck = decks.get(String(isFiltered ? row.odid : row.did)) ?? 'Default';
		const card = readCard(row, isFiltered, deck, reviews.get(String(row.id)) ?? [], dateOfDay);
		notes.get(String(row.nid))?.cards.push(card);
	}
	for (const { cards } of notes.values()) cards.sort((a, b) => a.ord - b.ord);

	const used = new Set([...notes.values()].map(({ noteType }) => noteType));
	return {
		noteTypes: [...noteTypes.values()].filter(({ id }) => used.has(id)),
		notes: [...notes.values()]
	};
}

function readCard(
	row: Row,
	isFiltered: boolean,
	deck: string,
	reviews: AnkiReview[],
	dateOfDay: (day: number) => Date | null
): AnkiCard {
	const queue = number(row.queue);
	let state = STATES[number(row.type)] ?? 'new';
	// How the scheduler before 2021 marked a card that is being learned again.
	if (state === 'review' && (queue === 1 || queue === 3)) state = 'relearning';

	const { s, d, lrt } = memory(row.data);
	const hasMemory = inRange(s, 0.0001, 100_000) && inRange(d, 1, 10);
	const interval = state === 'review' ? count(row.ivl) : 0;
	const reviewed = number(lrt) > 0 ? date(number(lrt) * 1000) : null;
	let lastReview = reviewed ?? reviews.at(-1)?.at ?? null;

	// A moment for a card in the middle of learning, otherwise a day.
	const isMoment = (due: number) => state !== 'review' && due > 1e9;
	const dateOf = (due: number) => (isMoment(due) ? date(due * 1000) : dateOfDay(due));
	// A filtered deck puts a place in its queue there, and keeps the date elsewhere.
	const isElsewhere = isFiltered && !isMoment(number(row.due));
	let due = dateOf((isElsewhere && number(row.odue)) || number(row.due));
	if (state === 'new') due = lastReview = null;
	else {
		due ??= lastReview ?? new Date(0);
		if (!lastReview && interval) lastReview = new Date(due.getTime() - interval * DAY);
	}

	return {
		ord: count(row.ord),
		deck,
		state,
		due,
		interval,
		stability: hasMemory ? s : null,
		difficulty: hasMemory ? d : null,
		ease: number(row.factor) > 0 ? count(row.factor) / 1000 : null,
		reps: count(row.reps),
		lapses: count(row.lapses),
		// How many are left, of the two that Anki has unless told otherwise.
		step: state === 'learning' ? Math.min(1, Math.max(0, 2 - (count(row.left) % 1000))) : 0,
		suspended: queue === -1,
		lastReview,
		reviews
	};
}

/** The reviews of each card, by its id. */
function readReviews(collection: CollectionFile) {
	const reviews = new Map<string, AnkiReview[]>();
	const isNew = new Map<string, boolean>();
	const columns = `id, ${id('cid')}, ease, ivl, factor, time, type`;
	for (const row of collection.table('revlog', columns, MAX_REVIEWS)) {
		const card = String(row.cid);
		const rating = number(row.ease);
		const type = number(row.type);
		const at = date(number(row.id));
		if (rating === 0 && type === 4 && number(row.factor) === 0) isNew.set(card, true); // "Reset"
		if (!at || type > 3 || rating < 1 || rating > 4) continue;
		// Only looked at in a filtered deck, without any effect on the schedule.
		if (type === 3 && number(row.factor) === 0) continue;
		const state = type === 0 ? 'learning' : type === 2 ? 'relearning' : 'review';
		const list = reviews.get(card) ?? [];
		list.push({
			at,
			rating: rating as AnkiReview['rating'],
			// The history may begin later, and then the first one there is says nothing about new cards.
			state: type === 0 && (isNew.get(card) ?? true) ? 'new' : state,
			interval: count(row.ivl),
			took: count(row.time)
		});
		if (list.length > 2 * REVIEWS_KEPT) list.splice(0, list.length - REVIEWS_KEPT);
		isNew.set(card, false);
		reviews.set(card, list);
	}
	return reviews;
}

/**
 * When a day of the collection begins. Anki counts them from the one it was created on, and starts
 * them at an hour of the night.
 */
function calendar(created: number, config: Record<string, unknown>) {
	const { creationOffset: offset, rollover } = config;
	let firstDay = created * 1000;
	if (typeof offset === 'number') {
		const toUtc = offset * 60_000;
		const midnight = Math.floor((firstDay - toUtc) / DAY) * DAY + toUtc;
		firstDay = midnight + (inRange(rollover, 0, 23) ? rollover : 4) * HOUR;
	}
	// An hour later than it begins, as the clocks may have changed since the collection was created.
	return (day: number) => date(firstDay + day * DAY + HOUR);
}

function noteTypesOfJson(col: Row) {
	const noteTypes = new Map<string, AnkiNoteType>();
	for (const [id, model] of Object.entries(json(col.models))) {
		const { name, type, flds, tmpls } = model as Record<string, unknown>;
		const inOrder = (list: unknown) =>
			(list as Record<string, unknown>[]).toSorted((a, b) => number(a.ord) - number(b.ord));
		noteTypes.set(id, {
			id,
			name: nameOf(name),
			fields: inOrder(flds).slice(0, FIELDS_MAX).map((field) => nameOf(field.name)),
			templates: inOrder(tmpls).slice(0, FIELDS_MAX).map((template) => ({
				name: nameOf(template.name),
				front: templateOf(template.qfmt),
				back: templateOf(template.afmt)
			})),
			cloze: type === 1
		});
	}
	return noteTypes;
}

function noteTypesOfTables(collection: CollectionFile) {
	const noteTypes = new Map<string, AnkiNoteType>();
	for (const row of collection.table('notetypes', `${id('id')}, name, config`, MAX_OTHER)) {
		const cloze = message(row.config).get(1) === 1;
		const name = nameOf(row.name);
		noteTypes.set(String(row.id), { id: String(row.id), name, fields: [], templates: [], cloze });
	}
	const inOrder = (table: string, columns: string) =>
		[...collection.table(table, `${id('ntid')}, ord, name${columns}`, MAX_OTHER)].sort(
			(a, b) => number(a.ord) - number(b.ord)
		);
	for (const row of inOrder('fields', '')) {
		const fields = noteTypes.get(String(row.ntid))?.fields;
		if (fields && fields.length < FIELDS_MAX) fields.push(nameOf(row.name));
	}
	for (const row of inOrder('templates', ', config')) {
		const templates = noteTypes.get(String(row.ntid))?.templates;
		if (!templates || templates.length >= FIELDS_MAX) continue;
		const config = message(row.config);
		const text = (field: number) =>
			templateOf(Buffer.from((config.get(field) as Buffer) ?? '').toString());
		templates.push({ name: nameOf(row.name), front: text(1), back: text(2) });
	}
	return noteTypes;
}

const decksOfJson = (col: Row) =>
	new Map(
		Object.entries(json(col.decks)).map(([id, deck]) => [
			id,
			nameOf((deck as { name: unknown }).name)
		])
	);

const decksOfTable = (collection: CollectionFile) =>
	new Map(
		[...collection.table('decks', `${id('id')}, name`, MAX_OTHER)].map((row) => [
			String(row.id),
			nameOf(cut(String(row.name), TEMPLATE_MAX).replaceAll('\x1f', '::'))
		])
	);

const configOfTable = (collection: CollectionFile) =>
	Object.fromEntries(
		[...collection.table('config', 'key, val', MAX_OTHER)]
			.filter(({ key }) => key === 'creationOffset' || key === 'rollover')
			.map(({ key, val }) => [key, json(Buffer.from(val as Uint8Array))])
	);

/** The numbers and texts of a Protocol Buffers message, by the number of the field. */
function message(value: unknown) {
	const bytes = Buffer.from(value as Uint8Array);
	const fields = new Map<number, number | Buffer>();
	let at = 0;
	const varint = () => {
		let result = 0;
		for (let factor = 1; ; factor *= 128) {
			const byte = bytes.readUInt8(at++);
			result += (byte & 127) * factor;
			if (byte < 128) return result;
		}
	};
	while (at < bytes.length) {
		const tag = varint();
		const type = tag % 8;
		if (type === 0) fields.set(Math.floor(tag / 8), varint());
		else if (type === 2) {
			const length = varint();
			fields.set(Math.floor(tag / 8), bytes.subarray(at, at + length));
			at += length;
		} else if (type === 1 || type === 5) at += type === 1 ? 8 : 4;
		else throw new PackageError('not-anki');
	}
	return fields;
}

/** As text: some decks from elsewhere have ids that a number cannot hold. */
const id = (column: string) => `CAST(${column} AS TEXT) AS ${column}`;

const number = (value: unknown) =>
	typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : 0;

/** A number that also fits in an integer of the database. */
const count = (value: unknown) => Math.min(Math.max(number(value), 0), 2 ** 31 - 1);

const inRange = (value: unknown, min: number, max: number): value is number =>
	typeof value === 'number' && value >= min && value <= max;

/** Null for what cannot be the date of a review: before 1970 or after 2286. */
const date = (ms: number) => (ms > 0 && ms < 1e13 ? new Date(ms) : null);

function json(value: unknown): Record<string, unknown> {
	const text = String(value);
	if (text.length > JSON_MAX) throw new PackageError('too-big');
	return JSON.parse(text);
}

/** What FSRS knows of a card. Empty without FSRS, and add-ons may have put anything there. */
function memory(data: unknown): Record<string, unknown> {
	try {
		return Object(json(data));
	} catch {
		return {};
	}
}
