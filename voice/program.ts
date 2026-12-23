// Runs a program that turns one thing into another, such as `lame`.
import { spawn } from 'node:child_process';

/** All that the program says about `input`. Fails unless it has ended well: half a sound is none. */
export function pipeThrough(program: string, args: string[], input: Uint8Array) {
	return new Promise<Buffer>((resolve, reject) => {
		const child = spawn(program, args, { stdio: ['pipe', 'pipe', 'ignore'] });
		const parts: Buffer[] = [];
		child.on('error', reject);
		// It may end without reading everything. How it ended says more than that.
		child.stdin.on('error', () => {});
		child.stdout.on('data', (part: Buffer) => parts.push(part));
		child.on('close', (code) => {
			const output = Buffer.concat(parts);
			if (code !== 0) reject(new Error(`${program} ended with ${code}`));
			else if (!output.length) reject(new Error(`${program} said nothing`));
			else resolve(output);
		});
		child.stdin.end(input);
	});
}
