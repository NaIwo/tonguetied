import { DatabaseSync, type SQLOutputValue } from 'node:sqlite';
import { MAX_BYTES, PackageError } from './unpack.ts';

export type Row = Record<string, SQLOutputValue>;

/** Longer than any real collection takes, for one that was made to never end. */
const MAX_TIME = 20_000;

/** A collection a stranger made. It is only read, and only in memory. */
export class CollectionFile {
	#db = new DatabaseSync(':memory:', { enableForeignKeyConstraints: false });
	#deadline = Date.now() + MAX_TIME;
	#bytes = 0;

	/** Changes the bytes it is given. */
	constructor(file: Uint8Array) {
		disarm(file);
		try {
			this.#db.exec('PRAGMA trusted_schema = OFF');
			this.#db.deserialize(file);
			this.#db.exec('PRAGMA query_only = ON');
			// Anything but tables and their indexes, such as views, could run queries of the stranger's.
			// The column `type` is no help: it can say something else than the SQL.
			for (const { sql } of this.#rows('SELECT sql FROM sqlite_master'))
				if (sql !== null && !/^CREATE (TABLE|INDEX|UNIQUE INDEX) /i.test(String(sql)))
					throw new PackageError('not-anki');
		} catch (error) {
			this.close();
			throw error;
		}
	}

	has(table: string) {
		return this.#columns(table).length > 0;
	}

	/** All rows of a table. More of them than `max` are too many. */
	*table(name: string, columns: string, max: number) {
		// Neither may a column be computed.
		if (this.#columns(name).some(({ hidden }) => hidden !== 0)) throw new PackageError('not-anki');
		let count = 0;
		// No index: their order is of a collation that only Anki has.
		for (const row of this.#rows(`SELECT ${columns} FROM ${name} NOT INDEXED LIMIT ${max + 1}`)) {
			if (++count > max) throw new PackageError('too-big');
			yield row;
		}
	}

	close() {
		this.#db.close();
	}

	#columns(table: string) {
		return [...this.#rows(`PRAGMA table_xinfo(${table})`)];
	}

	*#rows(sql: string): Generator<Row> {
		for (const row of this.#db.prepare(sql).iterate() as Iterable<Row>) {
			// In a broken file one page can be in many places, so that it seems to hold far more.
			for (const value of Object.values(row))
				if (typeof value === 'string' || value instanceof Uint8Array) this.#bytes += value.length;
			if (this.#bytes > MAX_BYTES || Date.now() > this.#deadline) throw new PackageError('too-big');
			yield row;
		}
	}
}

/**
 * Makes the file safe to open. SQLite reads the list of tables and its statistics at once and to the
 * end, so a list that goes in circles would never let go: every page of it may come up only once.
 */
function disarm(file: Uint8Array) {
	const bytes = Buffer.from(file.buffer, file.byteOffset, file.length);
	const pageSize = bytes.readUInt16BE(16) === 1 ? 65536 : bytes.readUInt16BE(16);
	const isUtf8 = bytes.readUInt32BE(56) === 1;
	if (bytes.toString('latin1', 0, 16) !== 'SQLite format 3\0' || pageSize < 512 || !isUtf8)
		throw new PackageError('not-anki');
	// Not a write-ahead log: it would be in another file, and SQLite refuses it in memory.
	bytes[18] = bytes[19] = 1;

	const pages = [1];
	for (let index = 0; index < pages.length; index++) {
		const start = (pages[index]! - 1) * pageSize;
		const page = bytes.subarray(start, start + pageSize);
		const header = index === 0 ? 100 : 0;
		const cells = page.readUInt16BE(header + 3);
		const isLeaf = page[header] === 13;
		if (!isLeaf) {
			if (page[header] !== 5) throw new PackageError('not-anki');
			for (let cell = 0; cell < cells; cell++)
				pages.push(page.readUInt32BE(page.readUInt16BE(header + 12 + cell * 2)));
			pages.push(page.readUInt32BE(header + 8));
			// A real one takes a page or two.
			if (pages.length > 100 || new Set(pages).size < pages.length)
				throw new PackageError('not-anki');
			continue;
		}
		for (let cell = 0; cell < cells; cell++) {
			// How long the entry is, in groups of 7 bits. None of Anki's needs more than its page.
			let at = page.readUInt16BE(header + 8 + cell * 2);
			let length = 0;
			do length = length * 128 + (page.readUInt8(at) & 127);
			while (page.readUInt8(at++) & 128);
			if (length > pageSize - bytes[20]! - 35) throw new PackageError('not-anki');
		}
		// Statistics become a table like any other, and Anki's own collation one that SQLite knows.
		const text = page.toString('latin1');
		for (const { 0: word, index: at } of text.matchAll(/sqlite_stat|unicase/gi))
			page.write(word.length === 7 ? 'BINARY ' : 'unused_stat', at, 'latin1');
	}
}
