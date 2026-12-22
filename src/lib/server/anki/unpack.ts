import { inflateRawSync, zstdDecompressSync } from 'node:zlib';

export class PackageError extends Error {
	reason: 'not-anki' | 'too-big';

	constructor(reason: 'not-anki' | 'too-big', cause?: unknown) {
		super(reason === 'too-big' ? 'The Anki package is too big.' : 'Not an Anki package.', { cause });
		this.name = 'PackageError';
		this.reason = reason;
	}
}

/** How big the collection may be once it is unpacked. */
export const MAX_BYTES = 200 * 1024 * 1024;

// The newest first: next to it lies an older one that only says "please update".
const COLLECTIONS = ['collection.anki21b', 'collection.anki21', 'collection.anki2'];

type Entry = { method: number; size: number; header: number };

/**
 * The collection of a package, as an SQLite database. Reads the list of files of the zip itself, so
 * that the media are never touched and the size is limited while unpacking: the sizes a zip states
 * can be lies. The result is a copy.
 */
export function unpackCollection(file: Uint8Array, limit = MAX_BYTES): Uint8Array {
	const entries = listFiles(file);
	const name = COLLECTIONS.find((name) => entries.has(name));
	if (!name) throw new PackageError('not-anki');
	const { method, size, header } = entries.get(name)!;
	const view = viewOf(file);
	if (view.getUint32(header, true) !== 0x04034b50) throw new PackageError('not-anki');
	const start = header + 30 + view.getUint16(header + 26, true) + view.getUint16(header + 28, true);
	if (start + size > file.length) throw new PackageError('not-anki');
	let data = file.subarray(start, start + size);
	if (method === 8) data = bounded(inflateRawSync, data, limit);
	else if (method !== 0) throw new PackageError('not-anki');
	else if (size <= limit) data = data.slice();
	if (name === 'collection.anki21b') data = bounded(zstdDecompressSync, data, limit);
	if (data.length > limit) throw new PackageError('too-big');
	return data;
}

const viewOf = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset, bytes.length);

function bounded(
	unpack: (data: Uint8Array, options: { maxOutputLength: number }) => Uint8Array,
	data: Uint8Array,
	limit: number
) {
	try {
		return unpack(data, { maxOutputLength: limit });
	} catch (error) {
		const tooBig = (error as NodeJS.ErrnoException).code === 'ERR_BUFFER_TOO_LARGE';
		throw new PackageError(tooBig ? 'too-big' : 'not-anki', error);
	}
}

/** The collections among the files of a zip. */
function listFiles(file: Uint8Array) {
	const view = viewOf(file);
	// The end of the list is at the end of the file, before a comment of up to 64 KB.
	let end = file.length - 22;
	while (end >= 0 && view.getUint32(end, true) !== 0x06054b50)
		if (--end < file.length - 22 - 0xffff) end = -1;
	if (end < 0) throw new PackageError('not-anki');

	const entries = new Map<string, Entry>();
	let at = view.getUint32(end + 16, true);
	while (at + 46 <= end && view.getUint32(at, true) === 0x02014b50) {
		const length = view.getUint16(at + 28, true);
		const name = Buffer.from(file.subarray(at + 46, at + 46 + Math.min(length, 32))).toString('latin1');
		if (COLLECTIONS.includes(name) && !entries.has(name))
			entries.set(name, {
				method: view.getUint16(at + 10, true),
				size: view.getUint32(at + 20, true),
				header: view.getUint32(at + 42, true)
			});
		at += 46 + length + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
	}
	return entries;
}
