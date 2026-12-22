// Runs a program that reads a file from somebody in a process of its own, with little memory and
// time. A file made to use up both only stops that process, and nobody's lesson.
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const MEMORY_MB = 640;
/** Of the whole process. What a file unpacks to is not in the memory that Node limits. */
const RESIDENT_MB = 1024;
const TIMEOUT = 60_000;
/** Of the whole answer. The database could not take much more. */
const ANSWER_MAX = 64 * 1024 * 1024;

let last: Promise<unknown> = Promise.resolve();

/**
 * Gives the file to the program and returns what it answers, or null if it did not get through.
 * One after another, so that several big files do not fill the memory together. Node runs the
 * TypeScript itself; the Dockerfile copies it, as it is not a part of the build.
 */
export function runApart(program: string, file: Uint8Array): Promise<string | null> {
	const reading = last.then(() => run(resolve('src/lib/server', program), file));
	last = reading.catch(() => {});
	return reading;
}

/** Only Linux tells, which is where the app runs. */
async function residentMb(pid: number) {
	const status = await readFile(`/proc/${pid}/status`, 'utf8').catch(() => '');
	return Number(/^VmRSS:\s+(\d+) kB/m.exec(status)?.[1] ?? 0) / 1024;
}

async function run(program: string, file: Uint8Array) {
	const child = spawn(process.execPath, [`--max-old-space-size=${MEMORY_MB}`, program], {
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
	const watch = setInterval(async () => {
		if (child.pid && (await residentMb(child.pid)) > RESIDENT_MB) child.kill('SIGKILL');
	}, 50);
	const code = await new Promise((done, fail) => {
		child.on('error', fail);
		child.on('close', done);
	}).finally(() => clearInterval(watch));
	return code === 0 ? Buffer.concat(chunks).toString() : null;
}
