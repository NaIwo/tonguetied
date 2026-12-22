// Reads a package in another process, see apart.ts.
import { runApart } from '../apart.ts';
import type { PackageSummary } from './describe.ts';
import { PackageError } from './unpack.ts';

export type ReadPackage = {
	summary: PackageSummary;
	/** An AnkiPackage as JSON, ready for the database. */
	content: string;
};

export async function readApart(file: Uint8Array): Promise<ReadPackage> {
	const answer = await runApart('anki/reader.ts', file);
	if (answer === null) throw new PackageError('too-big');
	const end = answer.indexOf('\n');
	if (end < 0) throw new PackageError(answer === 'not-anki' ? 'not-anki' : 'too-big');
	return { summary: JSON.parse(answer.slice(0, end)), content: answer.slice(end + 1) };
}
