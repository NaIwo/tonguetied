import { DatabaseSync } from 'node:sqlite';
import { strFromU8, unzipSync } from 'fflate';
import { expect, it } from 'vitest';
import { readPackage } from './read.ts';
import type { AnkiCard, AnkiExport, AnkiReview } from './types.ts';
import { writePackage } from './write.ts';

const now = new Date('2026-12-22T18:00:00Z');
const minutes = (count: number) => new Date(now.getTime() + count * 60_000);
const days = (count: number) => minutes(count * 24 * 60);

type Card = AnkiCard & { id: number };

const card = (id: number, changes: Partial<Card> = {}): Card => ({
	id,
	ord: 0,
	deck: 'Tonguetied::Italian',
	state: 'new',
	due: null,
	interval: 0,
	stability: null,
	difficulty: null,
	ease: null,
	reps: 0,
	lapses: 0,
	step: 0,
	suspended: false,
	lastReview: null,
	reviews: [],
	...changes
});

const review = (at: Date, state: AnkiCard['state'], interval: number): AnkiReview => ({
	at,
	rating: 3,
	state,
	interval,
	took: 4000
});

const content = (cards: Card[]): AnkiExport => ({
	noteType: {
		id: 1_700_000_000_000,
		name: 'Tonguetied',
		fields: ['Word', 'Meaning'],
		templates: [
			{ name: 'Recognise', front: '{{Word}}', back: '{{Meaning}}' },
			{ name: 'Recall', front: '{{Meaning}}', back: '{{Word}}' }
		],
		css: '.card { color: tomato }',
		changedAt: days(-10)
	},
	notes: cards.map((card, index) => ({
		id: 1_700_000_000_001 + index,
		guid: `guid-${index}`,
		fields: [`<b>word</b> ${index}`, 'meaning'],
		tags: ['tonguetied', 'two words'],
		changedAt: days(-1),
		cards: [card]
	})),
	media: { '_b.woff2': new Uint8Array([2]), '_a.woff2': new Uint8Array([1]) },
	desiredRetention: 0.9,
	utcOffset: 60,
	now
});

function rows(file: Uint8Array, sql: string) {
	const db = new DatabaseSync(':memory:');
	db.deserialize(unzipSync(file)['collection.anki21']!);
	return db.prepare(sql).all().map((row) => ({ ...row }));
}

const reviewed = card(1, {
	state: 'review',
	due: days(6),
	interval: 9,
	stability: 9.1235,
	difficulty: 5.432,
	ease: 2.5,
	reps: 3,
	lapses: 1,
	lastReview: days(-3),
	reviews: [review(days(-10), 'new', 0), review(days(-9), 'learning', 6), review(days(-3), 'review', 9)]
});

it('writes what the reader reads', () => {
	const cards = [
		reviewed,
		card(2),
		card(3, { ...reviewed, id: 3, suspended: true, due: days(-2), reviews: [] }),
		card(4, {
			state: 'learning',
			due: minutes(10),
			stability: 0.4,
			difficulty: 7,
			reps: 1,
			lastReview: minutes(-1),
			reviews: [review(minutes(-1), 'new', 0)]
		}),
		card(5, {
			state: 'learning',
			due: days(2),
			step: 1,
			reps: 1,
			lastReview: minutes(-2),
			reviews: [review(minutes(-2), 'new', 2)]
		}),
		card(6, {
			state: 'relearning',
			due: minutes(10),
			ease: 2.3,
			reps: 5,
			lapses: 2,
			deck: 'Elsewhere',
			lastReview: now,
			reviews: [review(days(-5), 'new', 5), review(now, 'review', 0)]
		})
	];
	const { notes, noteTypes } = readPackage(writePackage(content(cards)));
	expect(noteTypes).toMatchObject([
		{ id: '1700000000000', name: 'Tonguetied', fields: ['Word', 'Meaning'], cloze: false }
	]);
	expect(noteTypes[0]!.templates).toEqual(content([]).noteType.templates);
	expect(notes.map(({ guid, fields }) => [guid, ...fields])).toEqual(
		cards.map((_, index) => [`guid-${index}`, `word ${index}`, 'meaning'])
	);
	const day = (date: Date | null) => date?.toISOString().slice(0, 10);
	notes.forEach((note, index) => {
		const { id, due, reviews, ...rest } = cards[index]!;
		expect(note.cards).toMatchObject([rest]);
		expect(day(note.cards[0]!.due)).toBe(day(due));
		expect(note.cards[0]!.reviews.map((review) => ({ ...review, at: 0 }))).toEqual(
			reviews.map((review) => ({ ...review, at: 0 }))
		);
	});
});

it('keeps the order of new cards, and all ids', () => {
	const file = writePackage(content([card(30), card(10, { ord: 1 }), card(20)]));
	expect(rows(file, 'SELECT id, nid, ord, due FROM cards ORDER BY due')).toEqual([
		{ id: 30, nid: 1_700_000_000_001, ord: 0, due: 0 },
		{ id: 10, nid: 1_700_000_000_002, ord: 1, due: 1 },
		{ id: 20, nid: 1_700_000_000_003, ord: 0, due: 2 }
	]);
	expect(rows(file, 'SELECT DISTINCT tags FROM notes')).toEqual([{ tags: ' tonguetied two_words ' }]);
});

it('keeps the state of FSRS where Anki looks for it', () => {
	const file = writePackage(content([reviewed]));
	expect(JSON.parse(String(rows(file, 'SELECT data FROM cards')[0]!.data))).toEqual({
		pos: 0,
		s: 9.1235,
		d: 5.432,
		dr: 0.9,
		decay: 0.154,
		lrt: days(-3).getTime() / 1000
	});
});

it('keeps two reviews of the same moment', () => {
	const at = days(-1);
	const twice = [1, 2].map((id) => card(id, { ...reviewed, id, reviews: [review(at, 'new', 1)] }));
	expect(rows(writePackage(content(twice)), 'SELECT id, cid FROM revlog')).toEqual([
		{ id: at.getTime(), cid: 1 },
		{ id: at.getTime() + 1, cid: 2 }
	]);
});

it('finds the day of a card due when it begins, also after the clocks change', () => {
	// In Warsaw, where it is two hours after UTC in summer and one hour in winter.
	for (const [today, utcOffset, due] of [
		['2026-07-01T10:00:00Z', 120, '2026-12-01T03:00:00Z'],
		['2026-12-01T10:00:00Z', 60, '2027-07-01T02:00:00Z']
	] as const) {
		const file = writePackage({
			...content([card(1, { ...reviewed, due: new Date(due), lastReview: null, reviews: [] })]),
			now: new Date(today),
			utcOffset
		});
		const distance = (Date.parse(due.slice(0, 10)) - Date.parse(today.slice(0, 10))) / 86_400_000;
		expect(rows(file, 'SELECT due FROM cards')).toEqual([{ due: distance }]);
	}
});

it('writes the decks around a deck, and the media', () => {
	const file = writePackage(content([card(1, { deck: 'A::B::C' }), card(2, { deck: 'A::D' })]));
	const [{ decks }] = rows(file, 'SELECT decks FROM col') as [{ decks: string }];
	const names = Object.values(JSON.parse(decks) as Record<string, { name: string }>);
	expect(names.map(({ name }) => name).sort()).toEqual(['A', 'A::B', 'A::B::C', 'A::D', 'Default']);
	const files = unzipSync(file);
	expect(JSON.parse(strFromU8(files.media!))).toEqual({ 0: '_a.woff2', 1: '_b.woff2' });
	expect([files[0], files[1]]).toEqual([new Uint8Array([1]), new Uint8Array([2])]);
});

it('writes the same file for the same content', () => {
	expect(writePackage(content([reviewed]))).toEqual(writePackage(content([reviewed])));
	expect(readPackage(writePackage(content([])))).toEqual({ noteTypes: [], notes: [] });
});
