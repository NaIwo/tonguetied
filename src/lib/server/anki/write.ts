import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { strToU8, zipSync } from 'fflate';
import { toText } from './text.ts';
import type { AnkiCard, AnkiExport } from './types.ts';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** The hour at which a day begins in Anki. */
const ROLLOVER = 4;
/** How fast FSRS-6 forgets with its default parameters. Without it Anki takes that of FSRS-5. */
const DECAY = 0.154;
/** "Never synchronised", for every row. */
const USN = -1;

const TYPES = { new: 0, learning: 1, review: 2, relearning: 3 } as const;
const QUEUE = { suspended: -1, new: 0, learning: 1, review: 2, learningInDays: 3 } as const;

/**
 * Writes an .apkg in the older of Anki's two formats, which every version of today reads. Notes that
 * Anki already has are recognised by their guid, and updated if they have changed since.
 */
export function writePackage(content: AnkiExport): Uint8Array {
	const names = Object.keys(content.media).sort();
	const files: Record<string, Uint8Array> = {
		// The version of the format.
		meta: Uint8Array.of(8, 2),
		'collection.anki21': writeCollection(content),
		media: strToU8(JSON.stringify(Object.fromEntries(names.map((name, index) => [index, name]))))
	};
	names.forEach((name, index) => (files[index] = content.media[name]!));
	return zipSync(files, { mtime: content.now });
}

function writeCollection({ noteType, notes, desiredRetention, utcOffset, now }: AnkiExport) {
	const cards = notes.flatMap((note) => note.cards);
	const offset = utcOffset * 60_000;
	// Which day of the learner's calendar it is, counted from 1970.
	const dayOf = (date: Date) => Math.floor((date.getTime() + offset - ROLLOVER * HOUR) / DAY);
	// Anki counts days from the one the collection was created on. All that happened comes after it.
	const firstDay = cards
		.flatMap((card) => [card.due, card.lastReview, ...card.reviews.map(({ at }) => at)])
		.reduce((first, date) => (date ? Math.min(first, dayOf(date)) : first), dayOf(now));
	const created = (firstDay * DAY + ROLLOVER * HOUR - offset) / 1000;

	const db = new DatabaseSync(':memory:');
	try {
		db.exec(SCHEMA);
		db.exec('BEGIN');
		const decks = deckIds(cards, noteType.id);
		db.prepare('INSERT INTO col VALUES (1, ?, ?, ?, 11, 0, 0, 0, ?, ?, ?, ?, ?)').run(
			created,
			now.getTime(),
			now.getTime(),
			JSON.stringify({ ...CONFIG, curModel: noteType.id, creationOffset: -utcOffset }),
			JSON.stringify({ [noteType.id]: model(noteType) }),
			JSON.stringify(Object.fromEntries([...decks].map(([name, id]) => [id, deck(id, name, now)]))),
			JSON.stringify(DECK_OPTIONS),
			'{}'
		);

		const addNote = db.prepare("INSERT INTO notes VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, '')");
		const addCard = db.prepare(
			`INSERT INTO cards VALUES (?, ?, ?, ?, ?, ${USN}, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, ?)`
		);
		const addReview = db.prepare(`INSERT INTO revlog VALUES (?, ?, ${USN}, ?, ?, ?, ?, ?, ?)`);
		const reviewIds = new Set<number>();

		notes.forEach((note, position) => {
			const first = toText(note.fields[0] ?? '');
			addNote.run(
				note.id,
				note.guid,
				noteType.id,
				seconds(note.changedAt),
				USN,
				note.tags.length ? ` ${note.tags.map((tag) => tag.replace(/\s+/g, '_')).join(' ')} ` : '',
				note.fields.map((field) => field.replaceAll('\x1f', '')).join('\x1f'),
				first,
				// How Anki finds notes that begin with the same field.
				parseInt(createHash('sha1').update(first).digest('hex').slice(0, 8), 16)
			);

			for (const card of note.cards) {
				const { queue, due } = placeInQueue(card, position, now, firstDay, dayOf);
				const isStarted = card.state === 'review' || card.state === 'relearning';
				const ease = isStarted ? Math.round((card.ease ?? 2.5) * 1000) : 0;
				addCard.run(
					card.id,
					note.id,
					decks.get(card.deck)!,
					card.ord,
					seconds(note.changedAt),
					TYPES[card.state],
					card.suspended ? QUEUE.suspended : queue,
					due,
					isStarted ? Math.max(1, Math.round(card.interval)) : 0,
					ease,
					card.reps,
					card.lapses,
					// Learning steps that are left, of two for a new card and one for a forgotten one.
					card.state === 'learning' ? Math.max(1, 2 - card.step) : Number(card.state === 'relearning'),
					JSON.stringify(cardData(card, position, desiredRetention))
				);

				let lastInterval = 0;
				for (const review of card.reviews) {
					// The moment is also the id.
					let id = review.at.getTime();
					while (reviewIds.has(id)) id++;
					reviewIds.add(id);
					const type = { new: 0, learning: 0, review: 1, relearning: 2 }[review.state];
					const interval = Math.round(review.interval);
					addReview.run(id, card.id, review.rating, interval, lastInterval, type && ease, review.took, type);
					lastInterval = interval;
				}
			}
		});
		db.exec('COMMIT');
		return db.serialize();
	} finally {
		db.close();
	}
}

/** Where a card waits: a place in the line for a new one, a moment while learning, else a day. */
function placeInQueue(
	{ state, due }: AnkiCard,
	position: number,
	now: Date,
	firstDay: number,
	dayOf: (date: Date) => number
) {
	if (state === 'new') return { queue: QUEUE.new, due: position };
	// Days begin an hour earlier or later once the clocks have changed.
	const day = dayOf(new Date((due ?? now).getTime() + HOUR));
	if (state === 'review') return { queue: QUEUE.review, due: day - firstDay };
	if (day > dayOf(new Date(now.getTime() + HOUR)))
		return { queue: QUEUE.learningInDays, due: day - firstDay };
	return { queue: QUEUE.learning, due: seconds(due ?? now) };
}

const cardData = ({ state, stability, difficulty, lastReview }: AnkiCard, pos: number, dr: number) =>
	state === 'new' || stability === null || difficulty === null
		? { pos }
		: {
				pos,
				s: round(stability, 4),
				d: round(difficulty, 3),
				dr: round(dr, 2),
				decay: DECAY,
				...(lastReview && { lrt: seconds(lastReview) })
			};

/** An id for every deck and the decks around it. Anki goes by the name and gives it an id of its own. */
function deckIds(cards: AnkiCard[], firstId: number) {
	const names = new Set(['Default']);
	for (const name of new Set(cards.map(({ deck }) => deck)))
		name.split('::').forEach((_, index, parts) => names.add(parts.slice(0, index + 1).join('::')));
	return new Map([...names].map((name, index) => [name, index === 0 ? 1 : firstId + index]));
}

const seconds = (date: Date) => Math.floor(date.getTime() / 1000);
const round = (value: number, places: number) => Number(value.toFixed(places));

const model = ({ id, name, fields, templates, css, changedAt }: AnkiExport['noteType']) => ({
	id,
	name,
	type: 0,
	mod: seconds(changedAt),
	usn: USN,
	sortf: 0,
	did: null,
	css,
	latexPre: '',
	latexPost: '',
	latexsvg: false,
	req: templates.map((_, ord) => [ord, 'any', [0]]),
	flds: fields.map((name, ord) => ({ name, ord, sticky: false, rtl: false, font: 'Arial', size: 20 })),
	tmpls: templates.map(({ name, front, back }, ord) => ({
		name,
		ord,
		qfmt: front,
		afmt: back,
		bqfmt: '',
		bafmt: '',
		did: null
	}))
});

const deck = (id: number, name: string, now: Date) => ({
	id,
	name,
	mod: seconds(now),
	usn: USN,
	lrnToday: [0, 0],
	revToday: [0, 0],
	newToday: [0, 0],
	timeToday: [0, 0],
	collapsed: false,
	browserCollapsed: false,
	desc: '',
	dyn: 0,
	conf: 1,
	extendNew: 0,
	extendRev: 0
});

const CONFIG = {
	schedVer: 2,
	sched2021: true,
	rollover: ROLLOVER,
	nextPos: 1,
	activeDecks: [1],
	curDeck: 1,
	sortType: 'noteFld',
	sortBackwards: false,
	addToCur: true,
	collapseTime: 1200,
	dayLearnFirst: false,
	dueCounts: true,
	estTimes: true,
	newSpread: 0,
	timeLim: 0
};

/** Anki wants some in the file, though it keeps its own. */
const DECK_OPTIONS = {
	1: {
		id: 1,
		name: 'Default',
		mod: 0,
		usn: 0,
		maxTaken: 60,
		autoplay: true,
		timer: 0,
		replayq: true,
		new: { bury: false, delays: [1, 10], initialFactor: 2500, ints: [1, 4, 0], order: 1, perDay: 20 },
		rev: { bury: false, ease4: 1.3, ivlFct: 1, maxIvl: 36500, perDay: 200, hardFactor: 1.2 },
		lapse: { delays: [10], leechAction: 1, leechFails: 8, minInt: 1, mult: 0 },
		dyn: false
	}
};

const SCHEMA = `
	CREATE TABLE col (
		id integer PRIMARY KEY, crt integer NOT NULL, mod integer NOT NULL, scm integer NOT NULL,
		ver integer NOT NULL, dty integer NOT NULL, usn integer NOT NULL, ls integer NOT NULL,
		conf text NOT NULL, models text NOT NULL, decks text NOT NULL, dconf text NOT NULL,
		tags text NOT NULL
	);
	CREATE TABLE notes (
		id integer PRIMARY KEY, guid text NOT NULL, mid integer NOT NULL, mod integer NOT NULL,
		usn integer NOT NULL, tags text NOT NULL, flds text NOT NULL, sfld integer NOT NULL,
		csum integer NOT NULL, flags integer NOT NULL, data text NOT NULL
	);
	CREATE TABLE cards (
		id integer PRIMARY KEY, nid integer NOT NULL, did integer NOT NULL, ord integer NOT NULL,
		mod integer NOT NULL, usn integer NOT NULL, type integer NOT NULL, queue integer NOT NULL,
		due integer NOT NULL, ivl integer NOT NULL, factor integer NOT NULL, reps integer NOT NULL,
		lapses integer NOT NULL, left integer NOT NULL, odue integer NOT NULL, odid integer NOT NULL,
		flags integer NOT NULL, data text NOT NULL
	);
	CREATE TABLE revlog (
		id integer PRIMARY KEY, cid integer NOT NULL, usn integer NOT NULL, ease integer NOT NULL,
		ivl integer NOT NULL, lastIvl integer NOT NULL, factor integer NOT NULL,
		time integer NOT NULL, type integer NOT NULL
	);
	CREATE TABLE graves (usn integer NOT NULL, oid integer NOT NULL, type integer NOT NULL);
	CREATE INDEX ix_notes_usn ON notes (usn);
	CREATE INDEX ix_cards_usn ON cards (usn);
	CREATE INDEX ix_revlog_usn ON revlog (usn);
	CREATE INDEX ix_cards_nid ON cards (nid);
	CREATE INDEX ix_cards_sched ON cards (did, queue, due);
	CREATE INDEX ix_revlog_cid ON revlog (cid);
	CREATE INDEX ix_notes_csum ON notes (csum);
`;
