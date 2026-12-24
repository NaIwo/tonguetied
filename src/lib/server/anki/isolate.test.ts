import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { zstdCompressSync } from 'node:zlib';
import { zipSync } from 'fflate';
import { expect, it } from 'vitest';
import { readApart } from './isolate.ts';
import type { AnkiPackage } from './types.ts';

type Notes = { text?: string; count?: number; field?: string; models?: string };

/** A small file that is huge once it is unpacked. */
function hostile({ text = 'casa\x1fdom', count = 1, field = 'Back', models }: Notes) {
	const db = new DatabaseSync(':memory:');
	db.exec(`CREATE TABLE col (crt, conf, models, decks);
		CREATE TABLE notes (id integer PRIMARY KEY, guid, mid, flds, tags);
		CREATE TABLE cards (id integer PRIMARY KEY, nid, did, odid, ord, type, queue, due, odue, ivl,
			factor, reps, lapses, left, data);
		CREATE TABLE revlog (id integer PRIMARY KEY, cid, ease, ivl, factor, time, type);
		INSERT INTO cards VALUES (1, 1, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, '')`);
	const flds = ['Front', field].map((name, ord) => ({ name, ord }));
	const type = { name: 'Basic', type: 0, flds, tmpls: [] };
	db.prepare('INSERT INTO col VALUES (1, ?, ?, ?)').run(
		'{}',
		models ?? JSON.stringify({ 1: type }),
		JSON.stringify({ 1: { name: 'Default' } })
	);
	const note = db.prepare("INSERT INTO notes VALUES (?, 'g' || ?, 1, ?, '')");
	for (let id = 1; id <= count; id++) note.run(id, id, text);
	const file = zipSync({ 'collection.anki21b': zstdCompressSync(db.serialize()) });
	db.close();
	return file;
}

const contentOf = async (file: Uint8Array) =>
	JSON.parse((await readApart(file)).content) as AnkiPackage;

it('reads a package in a process of its own', async () => {
	const file = readFileSync(new URL('fixtures/new.apkg', import.meta.url));
	const { summary, content } = await readApart(file);
	const { notes } = JSON.parse(content) as AnkiPackage;
	expect(summary.notes).toBe(notes.length);
	expect(summary.noteTypes[0]!.fields[0]!.sample).not.toBe('');
	await expect(readApart(Buffer.from('hello'))).rejects.toMatchObject({ reason: 'not-anki' });
	// A failure is not the end of the ones that follow.
	expect((await readApart(file)).content).toBe(content);
});

it('takes no more of a text than it needs', async () => {
	const [many] = (await contentOf(hostile({ text: '\x1f'.repeat(50_000_000) }))).notes;
	expect(many!.fields.length).toBeLessThanOrEqual(100);
	const accents = 'a' + '\u0301\u0323'.repeat(2_000_000);
	const [note] = (await contentOf(hostile({ text: accents }))).notes;
	expect(note!.fields[0]!.length).toBeLessThan(20);
	const { summary } = await readApart(hostile({ field: 'example'.repeat(60_000) }));
	expect(summary.noteTypes[0]!.fields[1]!.name).toHaveLength(200);
}, 20_000);

it('survives a file that would fill the memory', async () => {
	const models = `{"1":[${'[],'.repeat(30_000_000)}0]}`;
	await expect(readApart(hostile({ models }))).rejects.toMatchObject({ reason: 'too-big' });
	const text = Array(100).fill('a'.repeat(5000)).join('\x1f');
	await expect(readApart(hostile({ text, count: 300 }))).rejects.toMatchObject({
		reason: 'too-big'
	});
}, 90_000);
