import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VOICES as ROLES } from '../src/lib/listening.ts';
import { SPOKEN_LANGUAGES } from '../src/lib/speech.ts';
import { pipeThrough } from './program.ts';
import { createService, LANGUAGES, partsOf, VOICES, type Wanted } from './service.ts';

const hello: Wanted = { language: 'es', voice: 'woman', text: 'Hola' };
let speak = vi.fn<(wanted: Wanted, onPart: () => void) => Promise<Uint8Array>>();
const onStuck = vi.fn();
let server: ReturnType<typeof createService>;
let url = '';

beforeEach(async () => {
	speak = vi.fn(async ({ text }) => Buffer.from(text));
	onStuck.mockReset();
	vi.spyOn(console, 'error').mockImplementation(() => {});
	server = createService({ speak: (...all) => speak(...all), onStuck, stuckAfter: 150 });
	await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
	url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterEach(() => {
	server.closeAllConnections();
	server.close();
});

const ask = (body: unknown = hello) =>
	fetch(`${url}/speak`, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) });
const health = async () => (await fetch(`${url}/health`)).status;

it('knows the same languages and voices as the app', () => {
	expect(LANGUAGES).toEqual(SPOKEN_LANGUAGES);
	expect(VOICES).toEqual(ROLES);
});

describe('the service', () => {
	it('answers with the sound', async () => {
		const response = await ask();
		expect(response.headers.get('content-type')).toBe('audio/mpeg');
		expect([response.status, await response.text()]).toEqual([200, 'Hola']);
		expect(speak.mock.calls[0]?.[0]).toEqual(hello);
	});

	it('says every line of a text in one go', () => {
		expect(partsOf('Sí.\n\nNo, dott. Rossi.\n')).toEqual(['Sí.', 'No, dott. Rossi.']);
	});

	it('refuses what it cannot read', async () => {
		const wrong = [
			...[{ voice: 'robot' }, { voice: 'constructor' }, { language: 'pt' }, { text: ' ' }, { text: 7 }],
			{ text: 'a'.repeat(1001) }
		];
		for (const one of wrong) expect((await ask({ ...hello, ...one })).status).toBe(400);
		for (const body of ['{', 'null', 'a'.repeat(20_000)]) expect((await ask(body)).status).toBe(400);
		expect((await fetch(`${url}/speak`)).status).toBe(404);
		expect((await fetch(`${url}/`)).status).toBe(404);
		expect(speak).not.toHaveBeenCalled();
	});

	it('does one after another, and no more than it can', async () => {
		let atWork = 0;
		let most = 0;
		let begin = () => {};
		const isFull = new Promise<void>((resolve) => (begin = resolve));
		speak.mockImplementation(async (_, onPart) => {
			most = Math.max(most, ++atWork);
			await isFull;
			await new Promise((resolve) => setTimeout(resolve, 1));
			onPart();
			atWork--;
			return Buffer.from('x');
		});
		let refused = 0;
		const statuses = await Promise.all(
			Array.from({ length: 25 }, async () => {
				const { status } = await ask();
				if (status === 503 && ++refused === 5) begin();
				return status;
			})
		);
		expect(most).toBe(1);
		expect(statuses.filter((status) => status === 200)).toHaveLength(20);
		expect(statuses.filter((status) => status === 503)).toHaveLength(5);
	});

	it('goes on after a line that did not work', async () => {
		speak.mockRejectedValueOnce(new Error('lame ended with 1'));
		expect((await ask()).status).toBe(500);
		expect(await health()).toBe(200);
		expect((await ask()).status).toBe(200);
	});

	it('says that it is not well when a line does not get anywhere', async () => {
		let end = (_: Uint8Array) => {};
		speak.mockReturnValueOnce(new Promise((resolve) => (end = resolve)));
		expect((await ask()).status).toBe(504);
		expect(await health()).toBe(503);
		expect((await ask()).status).toBe(503);
		await vi.waitFor(() => expect(onStuck).toHaveBeenCalledOnce());
		end(Buffer.from('late'));
		await vi.waitFor(async () => expect(await health()).toBe(200));
		expect((await ask()).status).toBe(200);
	});

	it('leaves a long line alone that gets on part by part', async () => {
		speak.mockImplementationOnce(async (_, onPart) => {
			for (let part = 0; part < 4; part++) {
				await new Promise((resolve) => setTimeout(resolve, 80));
				onPart();
			}
			return Buffer.from('long');
		});
		expect(await (await ask()).text()).toBe('long');
		expect(onStuck).not.toHaveBeenCalled();
	});
});

describe('pipeThrough', () => {
	const run = (script: string, input = 'abc') =>
		pipeThrough(process.execPath, ['-e', script], Buffer.from(input));

	it('gives back all that a program has made', async () => {
		const big = 'x'.repeat(300_000);
		expect((await run('process.stdin.pipe(process.stdout)', big)).toString()).toBe(big);
	});

	it('takes nothing from a program that has failed', async () => {
		await expect(run('process.stdout.write("half"); process.exitCode = 1')).rejects.toThrow('ended with 1');
		await expect(run('process.stdout.write("half", () => process.kill(process.pid))')).rejects.toThrow('ended');
		await expect(run('')).rejects.toThrow('said nothing');
		await expect(pipeThrough('/nowhere/lame', [], Buffer.from(''))).rejects.toThrow('ENOENT');
	});
});
