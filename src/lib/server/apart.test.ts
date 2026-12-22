import { expect, it } from 'vitest';
import { runApart } from './apart.ts';

// Elsewhere nobody says how much memory a process has.
it.runIf(process.platform === 'linux')('stops a program that takes too much memory', async () => {
	const started = Date.now();
	expect(await runApart('../../test/greedy.ts', new Uint8Array())).toBeNull();
	expect(Date.now() - started).toBeLessThan(20_000);
}, 30_000);
