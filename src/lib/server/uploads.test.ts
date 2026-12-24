import { expect, it } from 'vitest';
import { holdFiles, takeUpload, uploadMax } from './uploads.ts';

const MB = 1024 * 1024;
const to = (id: string, address: string) =>
	uploadMax({ route: { id: id as '/' }, url: new URL(address, 'http://localhost') });

it('allows long bodies only for the action that takes files', () => {
	expect(to('/(app)/reading/own', '/reading/own')).toBe(50 * MB);
	expect(to('/(app)/reading/own', '/reading/own?/import')).toBeNull();
	expect(to('/(app)/reading', '/reading?/start')).toBeNull();
	expect(to('/(app)/words/anki', '/words/anki?a=1&/upload')).toBe(100 * MB);
	// The first one runs.
	expect(to('/(app)/words/anki', '/words/anki?/import&/upload')).toBeNull();
	expect(to('/(app)/words', '/words?/import')).toBeNull();
	expect(to('/(app)/pronunciation', '/pronunciation')).toBeGreaterThan(960_000);
	expect(to('/(app)/pronunciation', '/pronunciation?/import')).toBeNull();
});

it('holds only as many files as there is room for', () => {
	const first = holdFiles('sam', 300 * MB, 2);
	expect(first).not.toBeNull();
	expect(holdFiles('ida', 200 * MB)).toBeNull();
	const second = holdFiles('sam', 50 * MB, 2);
	expect(second).not.toBeNull();
	expect(holdFiles('sam', 1, 2)).toBeNull();
	first?.();
	const other = holdFiles('ida', 200 * MB);
	expect(other).not.toBeNull();
	expect(holdFiles('ida', 1)).toBeNull();
	second?.();
	other?.();
	const all = holdFiles('ida', 400 * MB);
	expect(all).not.toBeNull();
	all?.();
});

const send = (body: ReadableStream | string) =>
	new Request('http://localhost', {
		method: 'POST',
		headers: { 'content-length': '100' },
		body,
		duplex: 'half'
	} as RequestInit);

it('takes one upload of a person at a time, and gives up on one that hardly moves', async () => {
	const { readable, writable } = new TransformStream();
	const writer = writable.getWriter();
	void writer.write(new TextEncoder().encode('a')).catch(() => {});
	const slow = takeUpload('sam', send(readable), (request) => request.text(), { patience: 100 });
	expect(await takeUpload('sam', send('b'), (request) => request.text())).toBeNull();
	expect(await takeUpload('ida', send('b'), (request) => request.text())).toBe('b');
	await expect(slow).rejects.toThrow('too slow');
	expect(await takeUpload('sam', send('c'), (request) => request.text())).toBe('c');
});
