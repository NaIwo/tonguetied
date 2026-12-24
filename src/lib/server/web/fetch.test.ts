import { createServer, type RequestListener } from 'node:http';
import type { AddressInfo } from 'node:net';
import { gzipSync } from 'node:zlib';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { fetchLink, fetchSound, isPublic, LinkError } from './fetch.ts';

/** Every name leads here, as in a network where somebody else decides about them. */
const names = vi.hoisted(() => ({ addresses: ['127.0.0.1'] }));
vi.mock('node:dns', async (original) => ({
	...(await original<typeof import('node:dns')>()),
	lookup: (_name: string, _options: unknown, done: (error: null, found: { address: string; family: number }[]) => void) =>
		done(null, names.addresses.map((address) => ({ address, family: address.includes(':') ? 6 : 4 })))
}));

const asked: { path: string; headers: Record<string, unknown> }[] = [];
let answer: RequestListener = (_, response) => void response.end();
const server = createServer((request, response) => {
	asked.push({ path: request.url ?? '', headers: request.headers });
	answer(request, response);
});
let port = 0;
beforeAll(async () => {
	await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
	port = (server.address() as AddressInfo).port;
});
afterAll(() => server.close());

const how = { language: 'it', isTrusted: (url: URL) => url.port === String(port) };
const at = (path: string) => new URL(`http://127.0.0.1:${port}${path}`);
const failureOf = async (work: Promise<unknown>) => {
	const error = await work.then(() => null, (error: unknown) => error);
	return error instanceof LinkError ? error.failure : error;
};

it('knows which addresses are out in the world', () => {
	for (const address of ['93.184.216.34', '8.8.8.8', '172.32.0.1', '2606:4700::1111', '2a00:1450:4001:81b::200e'])
		expect([address, isPublic(address)]).toEqual([address, true]);
	for (const address of [
		...['127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254', '100.64.0.1'],
		...['0.0.0.0', '224.0.0.1', '255.255.255.255', '198.18.0.1', '::1', '::', 'fe80::1', 'fd00::1', 'ff02::1'],
		...['::ffff:127.0.0.1', '::ffff:8.8.8.8', '64:ff9b::7f00:1', '2002:7f00:1::', '2001:db8::1', 'localhost', '']
	])
		expect([address, isPublic(address)]).toEqual([address, false]);
});

it('never asks anything in the network the server stands in', async () => {
	asked.length = 0;
	names.addresses = ['127.0.0.1'];
	for (const link of [
		...[at('/').href, 'http://127.0.0.1/', 'http://[::1]/', 'http://2130706433/', 'http://0x7f.1/', 'http://localhost/'],
		...['https://router.example/', 'http://169.254.169.254/latest/meta-data/', 'http://[::ffff:7f00:1]/'],
		...['ftp://example.com/', 'file:///etc/passwd', 'http://example.com:8080/', 'https://ola:secret@example.com/']
	])
		expect([link, await failureOf(fetchLink(new URL(link), { language: 'it' }))]).toEqual([link, 'address']);
	// One address in the world does not make up for the other.
	names.addresses = ['93.184.216.34', '10.0.0.1'];
	expect(await failureOf(fetchLink(new URL('https://both.example/'), { language: 'it' }))).toBe('address');
	expect(asked).toEqual([]);
});

it('checks every step of a redirect', async () => {
	asked.length = 0;
	names.addresses = ['127.0.0.1'];
	for (const target of ['http://127.0.0.1:1/', 'http://169.254.169.254/', 'http://inside.example/', 'file:///etc/passwd']) {
		answer = (_, response) => void response.writeHead(302, { location: target }).end();
		expect([target, await failureOf(fetchLink(at('/go'), how))]).toEqual([target, 'address']);
	}
	answer = (_, response) => void response.writeHead(302, { location: '/again' }).end();
	asked.length = 0;
	expect(await failureOf(fetchLink(at('/go'), how))).toBe('unreachable');
	expect(asked.length).toBeLessThan(8);
	answer = ({ url }, response) =>
		void (url === '/go'
			? response.writeHead(301, { location: 'there?x=1' }).end()
			: response.writeHead(200, { 'content-type': 'text/html; charset="ISO-8859-1"' }).end('<p>Ciao'));
	const { url, ...found } = await fetchLink(at('/go'), how);
	expect(url.href).toBe(at('/there?x=1').href);
	expect(found).toEqual({ type: 'page', charset: 'iso-8859-1', data: Buffer.from('<p>Ciao') });
});

it('says nothing about who asks', async () => {
	asked.length = 0;
	answer = (_, response) => void response.writeHead(200, { 'content-type': 'text/plain', 'set-cookie': 'a=b' }).end('Ciao');
	expect((await fetchLink(at('/a#b'), how)).type).toBe('text');
	const [one] = asked;
	expect(one?.path).toBe('/a');
	expect(Object.keys(one?.headers ?? {}).sort()).toEqual(['accept', 'accept-encoding', 'accept-language', 'connection', 'host', 'user-agent']);
});

it('takes pages and PDFs, packed or not, up to a size', async () => {
	const reply = (headers: Record<string, string>, body: Buffer | string = '', status = 200) => {
		answer = (_, response) => void response.writeHead(status, headers).end(body);
		return fetchLink(at('/'), how);
	};
	const packed = { 'content-type': 'text/html', 'content-encoding': 'gzip' };
	expect(String((await reply(packed, gzipSync('Ciao'))).data)).toBe('Ciao');
	expect((await reply({ 'content-type': 'application/pdf' }, '%PDF-')).type).toBe('pdf');
	// A little that unpacks to a lot.
	expect(await failureOf(reply(packed, gzipSync(Buffer.alloc(11 * 1024 * 1024))))).toBe('size');
	expect(await failureOf(reply(packed, 'not packed'))).toBe('unreachable');
	expect(await failureOf(reply({ 'content-type': 'video/mp4' }))).toBe('type');
	for (const [status, failure] of [[401, 'refused'], [402, 'refused'], [403, 'refused'], [404, 'missing'], [500, 'unreachable']] as const)
		expect([status, await failureOf(reply({ 'content-type': 'text/html' }, '', status))]).toEqual([status, failure]);
	expect(await failureOf(fetchLink(new URL('http://127.0.0.1:1/'), { language: 'it', isTrusted: () => true }))).toBe('unreachable');
});

it('gets a sound, only encrypted, only from the world and never a long one', async () => {
	names.addresses = ['127.0.0.1'];
	const sound = (type: string, body: Buffer | string = 'x'): RequestListener => (_, response) =>
		void response.writeHead(200, { 'Content-Type': type }).end(body);
	answer = sound('audio/mpeg', 'la la');
	expect(String(await fetchSound(at('/a.mp3'), how.isTrusted))).toBe('la la');
	expect(asked.at(-1)?.headers).not.toHaveProperty('accept-language');
	expect(await failureOf(fetchSound(at('/a.mp3')))).toBe('address');
	names.addresses = ['93.184.216.34'];
	expect(await failureOf(fetchSound(new URL('http://example.com/a.mp3')))).toBe('address');
	answer = sound('text/html');
	expect(await failureOf(fetchSound(at('/a.mp3'), how.isTrusted))).toBe('type');
	answer = sound('audio/mpeg', Buffer.alloc(4 * 1024 * 1024));
	expect(await failureOf(fetchSound(at('/a.mp3'), how.isTrusted))).toBe('size');
	// A redirect does not lead anywhere else either.
	answer = (_, response) => void response.writeHead(302, { Location: 'http://192.168.1.1/a.mp3' }).end();
	expect(await failureOf(fetchSound(at('/a.mp3'), how.isTrusted))).toBe('address');
});
