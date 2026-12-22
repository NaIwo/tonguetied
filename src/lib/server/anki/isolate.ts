// Reads a package in another process. A file made to use up all memory or time only stops that
// process, and nobody's lesson.
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import type { PackageSummary } from './describe.ts';
import { PackageError } from './unpack.ts';

/** Node runs the TypeScript itself. The Dockerfile copies it, as it is not a part of the build. */
const READER = resolve('src/lib/server/anki/reader.ts');
const MEMORY_MB = 640;
const TIMEOUT = 60_000;
/** Of the whole answer. The database could not take much more. */
const ANSWER_MAX = 64 * 1024 * 1024;

export type ReadPackage = {
	summary: PackageSummary;
	/** An AnkiPackage as JSON, ready for the database. */
	content: string;
};

let last: Promise<unknown> = Promise.resolve();

/** One after another, so that several big files do not fill the memory together. */
export function readApart(file: Uint8Array): Promise<ReadPackage> {
	const reading = last.then(() => run(file));
	last = reading.catch(() => {});
	return reading;
}

async function run(file: Uint8Array): Promise<ReadPackage> {
	const child = spawn(process.execPath, [`--max-old-space-size=${MEMORY_MB}`, READER], {
		env: { PATH: process.env.PATH },
		stdio: ['pipe', 'pipe', 'ignore'],
		timeout: TIMEOUT,
		killSignal: 'SIGKILL'
	});
	// It may be gone before it has read everything.
	child.stdin.on('error', () => {});
	child.stdin.end(file);

	const chunks: Buffer[] = [];
	let size = 0;
	child.stdout.on('data', (chunk: Buffer) => {
		size += chunk.length;
		if (size > ANSWER_MAX) child.kill('SIGKILL');
		else chunks.push(chunk);
	});
	const code = await new Promise((done, fail) => {
		child.on('error', fail);
		child.on('close', done);
	});
	if (code !== 0) throw new PackageError('too-big');

	const answer = Buffer.concat(chunks).toString();
	const end = answer.indexOf('\n');
	if (end < 0) throw new PackageError(answer === 'not-anki' ? 'not-anki' : 'too-big');
	return { summary: JSON.parse(answer.slice(0, end)), content: answer.slice(end + 1) };
}
