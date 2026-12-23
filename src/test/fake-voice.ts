#!/usr/bin/env node
// Stands in for the voices in tests: a service like `voice/`, whose sounds are silent but have the
// text in them. On its own it takes a port.
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { text } from 'node:stream/consumers';

export type Heard = { language: string; voice: string; text: string };

/** Half a second of silence with a title, as an MP3. */
export function soundOf(title: string) {
	const tag = Buffer.from(title).subarray(0, 100);
	const frame = Buffer.concat([Buffer.from([0xff, 0xfb, 0x50, 0xc4]), Buffer.alloc(204)]);
	return Buffer.concat([Buffer.from('ID3\x03\0\0\0\0\0'), Buffer.from([tag.length]), tag, ...Array(20).fill(frame)]);
}

export async function startFakeVoice(port = 0) {
	const heard: Heard[] = [];
	const fake = {
		heard,
		/** What it answers with instead of a sound. */
		status: 200,
		/** Or with this. */
		instead: null as Buffer | null,
		/** Nothing is answered before this is over. */
		until: Promise.resolve() as Promise<unknown>,
		url: '',
		close: () => {
			server.closeAllConnections();
			return new Promise((resolve) => server.close(resolve));
		}
	};
	const server = createServer(async (request, response) => {
		if (request.url === '/health') return response.writeHead(fake.status).end();
		const line: Heard = JSON.parse(await text(request));
		heard.push(line);
		await fake.until;
		if (fake.status !== 200) return response.writeHead(fake.status).end();
		response.writeHead(200, { 'Content-Type': 'audio/mpeg' }).end(fake.instead ?? soundOf(`${line.voice}: ${line.text}`));
	});
	await new Promise<void>((resolve) => server.listen(port, '127.0.0.1', resolve));
	fake.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
	return fake;
}

if (import.meta.main) await startFakeVoice(Number(process.argv[2]));
