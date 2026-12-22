import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { zstdCompressSync } from 'node:zlib';
import { unzipSync, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { PackageError, readPackage } from './read.ts';
import { toText } from './text.ts';
import { unpackCollection } from './unpack.ts';

// Anki 26.11 made these from one collection, with FSRS and in Warsaw: cards answered on three days
// through its own scheduler, some suspended, buried, reset or in filtered decks. Only the zip was
// packed again, to be smaller. What it should say about them comes from Anki too.
const fixture = (name: string) => readFileSync(new URL(`fixtures/${name}`, import.meta.url));

type Expected = {
	guid: string;
	noteType: string;
	html: string[];
	ord: number;
	deck: string;
	state: string;
	queue: number;
	dueDate: number | null;
	ivl: number;
	ease: number;
	stability: number | null;
	difficulty: number | null;
	reps: number;
	lapses: number;
	lastReview: number | null;
	revlog: { id: number; ease: number; ivl: number; factor: number; time: number; type: number }[];
};
const expected: Expected[] = JSON.parse(fixture('expected.json').toString());

const dayInWarsaw = (date: Date) => date.toLocaleDateString('sv', { timeZone: 'Europe/Warsaw' });

describe.each(['new.apkg', 'legacy.apkg', 'new.colpkg', 'legacy.colpkg'])('%s', (name) => {
	const { notes, noteTypes } = readPackage(fixture(name));
	const find = (guid: string) => notes.find((note) => note.guid === guid)!;

	it('has the note types that are in use', () => {
		expect(noteTypes.map(({ name, fields, cloze }) => ({ name, fields, cloze }))).toEqual(
			expect.arrayContaining([
				{ name: 'Basic', fields: ['Front', 'Back'], cloze: false },
				{ name: 'Basic (and reversed card)', fields: ['Front', 'Back'], cloze: false },
				{ name: 'Cloze', fields: ['Text', 'Back Extra'], cloze: true }
			])
		);
		expect(noteTypes).toHaveLength(3);
		expect(noteTypes.find(({ name }) => name === 'Basic (and reversed card)')!.templates).toEqual([
			{ name: 'Card 1', front: '{{Front}}', back: '{{FrontSide}}\n\n<hr id=answer>\n\n{{Back}}' },
			{ name: 'Card 2', front: '{{Back}}', back: '{{FrontSide}}\n\n<hr id=answer>\n\n{{Front}}' }
		]);
	});

	it('has the notes as plain text', () => {
		expect(notes).toHaveLength(new Set(expected.map(({ guid }) => guid)).size);
		for (const { guid, noteType, html } of expected) {
			const note = find(guid);
			expect(note.fields).toEqual(html.map(toText));
			expect(noteTypes.find(({ id }) => id === note.noteType)!.name).toBe(noteType);
		}
	});

	it('has the cards as Anki sees them', () => {
		expect(notes.flatMap(({ cards }) => cards)).toHaveLength(expected.length);
		for (const wanted of expected) {
			const card = find(wanted.guid).cards.find(({ ord }) => ord === wanted.ord)!;
			const { deck, state, stability, difficulty, reps, lapses } = wanted;
			const isNew = state === 'new';
			expect(card).toMatchObject({ deck, state, stability, difficulty, reps, lapses });
			expect(card.interval).toBe(state === 'review' ? wanted.ivl : 0);
			expect(card.ease).toBe(wanted.ease ? wanted.ease / 1000 : null);
			expect(card.suspended).toBe(wanted.queue === -1);
			expect(card.due && dayInWarsaw(card.due)).toBe(
				wanted.dueDate && dayInWarsaw(new Date(wanted.dueDate * 1000))
			);
			expect(card.lastReview && Math.floor(card.lastReview.getTime() / 1000)).toBe(
				isNew ? null : wanted.lastReview
			);
		}
	});

	it('has the reviews', () => {
		for (const { guid, ord, revlog } of expected) {
			// Without changes by hand, and previews in a filtered deck.
			const answers = revlog.filter(({ ease, factor }) => ease > 0 && factor > 0);
			expect(find(guid).cards.find((card) => card.ord === ord)!.reviews).toEqual(
				answers.map(({ id, ease, ivl, time, type }, index) => ({
					at: new Date(id),
					rating: ease,
					state: index === 0 ? 'new' : ['learning', 'review', 'relearning', 'review'][type],
					interval: Math.max(ivl, 0),
					took: time
				}))
			);
		}
	});
});

const reasonOf = (file: Uint8Array) => {
	try {
		readPackage(file);
	} catch (error) {
		return error instanceof PackageError ? error.reason : error;
	}
};

const legacy = unzipSync(fixture('legacy.apkg'))['collection.anki21']!;

/** The package after changes that Anki would not make. */
function tampered(change: (db: DatabaseSync) => void, after = (file: Buffer) => file) {
	const db = new DatabaseSync(':memory:');
	db.deserialize(legacy);
	change(db);
	const file = after(Buffer.from(db.serialize()));
	db.close();
	return zipSync({ 'collection.anki21': file });
}

/** Makes a table begin at pages that lead on to each other hundreds of times, down to its own. */
function endless(table: string) {
	let root = 0;
	return tampered(
		(db) => {
			db.exec('ANALYZE');
			const find = db.prepare('SELECT rootpage FROM sqlite_master WHERE name = ?');
			root = Number(find.get(table)!.rootpage);
			db.enableDefensive(false);
			db.exec('PRAGMA writable_schema = ON');
			const pages = Number(db.prepare('PRAGMA page_count').get()!.page_count);
			db.prepare('UPDATE sqlite_master SET rootpage = ? WHERE name = ?').run(pages + 1, table);
		},
		(file) => {
			const size = file.readUInt16BE(16);
			const pages = file.length / size;
			const extra = Array.from({ length: 6 }, (_, index) => {
				const next = index === 5 ? root : pages + index + 2;
				const page = Buffer.alloc(size);
				const cells = 400;
				page[0] = 5;
				page.writeUInt16BE(cells, 3);
				page.writeUInt16BE(size - cells * 5, 5);
				page.writeUInt32BE(next, 8);
				for (let cell = 0; cell < cells; cell++) {
					page.writeUInt16BE(size - (cell + 1) * 5, 12 + cell * 2);
					page.writeUInt32BE(next, size - (cell + 1) * 5);
				}
				return page;
			});
			file.writeUInt32BE(pages + extra.length, 28);
			return Buffer.concat([file, ...extra]);
		}
	);
}

it('reads a package that was only opened and saved', () => {
	expect(readPackage(tampered(() => {})).notes).toHaveLength(15);
});

it('refuses what is not a package', () => {
	expect(reasonOf(new Uint8Array())).toBe('not-anki');
	expect(reasonOf(Buffer.from('hello '.repeat(100)))).toBe('not-anki');
	expect(reasonOf(zipSync({ 'a.txt': Buffer.from('hello') }))).toBe('not-anki');
	for (const name of ['collection.anki2', 'collection.anki21', 'collection.anki21b'])
		for (const data of [Buffer.alloc(0), Buffer.from('hello'), Buffer.alloc(9999, 'SQLite format 3\0')])
			expect(reasonOf(zipSync({ [name]: data }))).toBe('not-anki');
	expect(reasonOf(tampered((db) => db.exec('DROP TABLE cards')))).toBe('not-anki');
	expect(reasonOf(tampered((db) => db.exec("UPDATE col SET models = '{'")))).toBe('not-anki');
	expect(reasonOf(tampered((db) => db.exec('DELETE FROM col')))).toBe('not-anki');
});

it('refuses tables that are really queries', () => {
	const forever = 'WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n)';
	expect(
		reasonOf(
			tampered((db) =>
				db.exec(`DROP TABLE revlog; CREATE VIEW revlog AS ${forever} SELECT i AS id FROM n WHERE i < 0`)
			)
		)
	).toBe('not-anki');
	const computed = `ALTER TABLE cards RENAME COLUMN data TO old;
		ALTER TABLE cards ADD COLUMN data text AS (hex(zeroblob(100000000)))`;
	expect(reasonOf(tampered((db) => db.exec(computed)))).toBe('not-anki');
});

it('does not follow tables that never end', () => {
	expect(reasonOf(endless('notes'))).toBe('too-big');
	// SQLite would read these to the end just to open the file.
	expect(readPackage(endless('sqlite_stat1')).notes).toHaveLength(15);
	const circle = Buffer.from(legacy);
	circle[100] = 5;
	circle.writeUInt32BE(1, 108);
	expect(reasonOf(zipSync({ 'collection.anki21': circle }))).toBe('not-anki');
});

it('refuses a package that is too big, whatever it says about its size', () => {
	const zeros = Buffer.alloc(3_000_000);
	const zip = Buffer.from(zipSync({ 'collection.anki2': zeros }));
	for (const lie of [false, true]) {
		// The size once unpacked, in the list of files.
		if (lie) zip.writeUInt32LE(10, zip.lastIndexOf('PK\x01\x02') + 24);
		expect(() => unpackCollection(zip, 1_000_000)).toThrow(PackageError);
		expect(() => unpackCollection(zip, 1_000_000)).toThrow('too big');
	}
	const zstd = zipSync({ 'collection.anki21b': zstdCompressSync(zeros) });
	expect(() => unpackCollection(zstd, 1_000_000)).toThrow('too big');
	expect(unpackCollection(zstd)).toHaveLength(zeros.length);

	const many = `INSERT INTO notes SELECT 1e6 + value, 'g' || value, mid, 0, 0, '', 'a', 'a', 0, 0, ''
		FROM (WITH RECURSIVE n(value) AS (SELECT 1 UNION ALL SELECT value + 1 FROM n LIMIT 20000)
			SELECT value FROM n), (SELECT mid FROM notes LIMIT 1)`;
	expect(reasonOf(tampered((db) => db.exec(many)))).toBe('too-big');
});

it('survives values that make no sense', () => {
	const file = tampered((db) =>
		db.exec(`UPDATE cards SET type = 2, queue = 2, due = 9e15, ivl = 9e15, factor = 'x', data = '[1';
			UPDATE cards SET data = '{"s": "x", "d": 1e999, "lrt": -5}' WHERE id % 2;
			UPDATE cards SET did = 5, reps = -1 WHERE id % 3 = 0;
			UPDATE revlog SET time = 9e15, ivl = 'x'`)
	);
	for (const card of readPackage(file).notes.flatMap(({ cards }) => cards)) {
		expect(card.due!.getTime()).not.toBeNaN();
		expect(card).toMatchObject({ stability: null, difficulty: null, ease: null });
		expect(card.interval).toBeLessThan(2 ** 31);
		expect(card.reps).toBeGreaterThanOrEqual(0);
	}
});

it('never fails in any other way, wherever the file is broken', () => {
	// The same numbers every time, as a failure has to be found again.
	let seed = 1;
	const random = (below: number) => (seed = (seed * 48271) % 2147483647) % below;
	const zstd = unzipSync(fixture('new.apkg'))['collection.anki21b']!;
	const collections = [legacy, unpackCollection(zipSync({ 'collection.anki21b': zstd }))];
	for (let round = 0; round < 300; round++) {
		const broken = Buffer.from(collections[round % 2]!);
		// Mostly where the structure is: the first pages, and the first bytes of the others.
		for (let change = 0; change < 1 + random(8); change++) {
			const page = 4096 * random(broken.length / 4096);
			broken[random(2) ? random(4096) : page + random(100)] = random(256);
		}
		const name = round % 4 < 2 ? 'collection.anki2' : 'collection.anki21';
		expect(reasonOf(zipSync({ [name]: broken }, { level: 0 }))).toBeOneOf([undefined, 'not-anki', 'too-big']);

		const zip = Buffer.from(fixture('new.apkg'));
		zip[random(2) ? random(zip.length) : zip.length - 1 - random(300)] = random(256);
		expect(reasonOf(zip.subarray(0, random(3) ? zip.length : random(zip.length)))).toBeOneOf([
			undefined,
			'not-anki',
			'too-big'
		]);
	}
});
