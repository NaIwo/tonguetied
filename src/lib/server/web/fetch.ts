// Opens a page that somebody has given the address of. The server stands in a network of its own, with
// things in it that are none of anybody's business, so only addresses out in the world are asked: each
// is looked up and checked before the connection, and the connection goes to the one that was checked.
import { lookup } from 'node:dns';
import { request as requestHttp, type IncomingMessage } from 'node:http';
import { request as requestHttps } from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';
import type { Readable } from 'node:stream';
import { createBrotliDecompress, createUnzip } from 'node:zlib';

export type LinkFailure =
	/** Nothing that can be opened from here. */
	| 'address'
	/** Only for people who are signed in, or not for programs. */
	| 'refused'
	| 'missing'
	| 'unreachable'
	/** Neither a page nor a PDF. */
	| 'type'
	| 'size';

export class LinkError extends Error {
	failure: LinkFailure;
	constructor(failure: LinkFailure, details = '') {
		super(`Link: ${failure}: ${details}`);
		this.failure = failure;
	}
}

const PRIVATE = new BlockList();
for (const [net, bits] of [
	...[['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16]],
	...[['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16]],
	...[['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3]]
] as [string, number][])
	PRIVATE.addSubnet(net, bits, 'ipv4');
/** All that is given out to anybody, and in it what is not, or leads to an IPv4 address in disguise. */
const WORLD = new BlockList();
WORLD.addSubnet('2000::', 3, 'ipv6');
for (const [net, bits] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]] as [string, number][])
	PRIVATE.addSubnet(net, bits, 'ipv6');

/** Whether an address is out in the world, and not in the network the server stands in. */
export function isPublic(address: string) {
	const family = isIP(address);
	if (family === 4) return !PRIVATE.check(address, 'ipv4');
	return family === 6 && WORLD.check(address, 'ipv6') && !PRIVATE.check(address, 'ipv6');
}

/** Looks a name up for a connection, which then has nowhere else to go. */
const lookUpPublic: LookupFunction = (hostname, options, callback) =>
	lookup(hostname, { ...options, all: true }, (error, addresses) => {
		if (error) return callback(error, '', 0);
		const [first] = addresses;
		// One of several could be the way in.
		if (!first || !addresses.every(({ address }) => isPublic(address)))
			return callback(new LinkError('address', 'not public'), '', 0);
		if (options.all) callback(null, addresses);
		else callback(null, first.address, first.family);
	});

const REDIRECTS_MAX = 5;
/** Of everything together, in milliseconds. */
const PATIENCE = 15_000;
/** What it unpacks to. A long article has a tenth of that, with all that is around it. */
export const PAGE_MAX = 10 * 1024 * 1024;

const STATUSES: Record<number, LinkFailure> = {
	401: 'refused',
	402: 'refused',
	403: 'refused',
	404: 'missing',
	410: 'missing',
	429: 'refused',
	451: 'refused'
};

export type Fetched = {
	/** Where it was in the end. */
	url: URL;
	type: 'page' | 'text' | 'pdf';
	/** As the server says it, if it does. */
	charset: string;
	data: Buffer;
};

type How = {
	/** The language to have it in, if there are several. */
	language?: string;
	accept?: string;
	/** Never over a connection that others can listen to or change. */
	isSecret?: boolean;
	/** Only for tests, whose pages are on this computer. */
	isTrusted?: (url: URL) => boolean;
};

/** Gets what is at an address, or throws a LinkError. Brings nothing along that says who asks. */
export const fetchLink = (link: URL, how: How): Promise<Fetched> => follow(link, how, take);

/** A sample of a voice has seconds, and not an hour. */
const SOUND_MAX = 3 * 1024 * 1024;
/** The same for a sound, as whoever plays it here would tell a stranger that they do. */
export const fetchSound = (link: URL, isTrusted?: How['isTrusted']) =>
	follow(link, { accept: 'audio/mpeg,audio/*;q=0.9', isSecret: true, isTrusted }, async (response) => {
		try {
			if (response.statusCode !== 200) throw refusal(response);
			const [type = ''] = (response.headers['content-type'] ?? '').toLowerCase().split(';');
			if (!/^(audio\/|application\/octet-stream$)/.test(type.trim())) throw new LinkError('type', 'no sound');
			return await unpack(response, SOUND_MAX);
		} finally {
			response.destroy();
		}
	});

async function follow<T>(link: URL, how: How, read: (response: IncomingMessage, url: URL) => Promise<T>) {
	const signal = AbortSignal.timeout(PATIENCE);
	let url = link;
	for (let step = 0; step <= REDIRECTS_MAX; step++) {
		const response = await ask(url, how, signal);
		const { statusCode = 0, headers } = response;
		const next = statusCode >= 300 && statusCode < 400 && headers.location;
		if (!next) return await read(response, url);
		response.destroy();
		const target = URL.parse(next, url);
		if (!target) throw new LinkError('unreachable', 'a redirect to nowhere');
		url = target;
	}
	throw new LinkError('unreachable', 'redirects without an end');
}

const unreachable = (error: unknown) =>
	error instanceof LinkError ? error : new LinkError('unreachable', String(Object(error).code ?? Object(error).name));

const PAGES = 'text/html,application/xhtml+xml,application/pdf;q=0.9,text/plain;q=0.8';
function ask(url: URL, { language, isTrusted, accept = PAGES, isSecret }: How, signal: AbortSignal) {
	const isHttps = url.protocol === 'https:';
	const isOurs = isTrusted?.(url) ?? false;
	const host = url.hostname.replace(/^\[|\]$/g, '');
	// Another port is seldom a page to read. For a number there is nothing to look up.
	const isFine = (isHttps || (url.protocol === 'http:' && !isSecret)) && !url.port && !url.username && !url.password;
	if (!isOurs && (!isFine || (isIP(host) && !isPublic(host)))) throw new LinkError('address', 'not allowed');
	return new Promise<IncomingMessage>((resolve, reject) => {
		const request = (isHttps ? requestHttps : requestHttp)(
			url,
			{
				...(!isOurs && { lookup: lookUpPublic }),
				agent: false,
				signal,
				headers: {
					'User-Agent': 'Mozilla/5.0 (compatible; reader)',
					Accept: accept,
					...(language && { 'Accept-Language': `${language},*;q=0.5` }),
					'Accept-Encoding': 'gzip, deflate, br'
				}
			},
			resolve
		);
		request.on('error', (error) => reject(unreachable(error)));
		request.end();
	});
}

const TYPES: Record<string, Fetched['type']> = {
	'text/html': 'page',
	'application/xhtml+xml': 'page',
	'text/plain': 'text',
	'application/pdf': 'pdf'
};

const refusal = ({ statusCode = 0 }: IncomingMessage) =>
	new LinkError(STATUSES[statusCode] ?? 'unreachable', String(statusCode));

async function take(response: IncomingMessage, url: URL): Promise<Fetched> {
	try {
		const { statusCode = 0, headers } = response;
		if (statusCode !== 200) throw refusal(response);
		const [type = '', ...more] = (headers['content-type'] ?? 'text/html').toLowerCase().split(';');
		const known = TYPES[type.trim()];
		if (!known) throw new LinkError('type', 'something else');
		const charset = /charset="?([\w-]+)/.exec(more.join(';'))?.[1] ?? '';
		return { url, type: known, charset, data: await unpack(response) };
	} finally {
		response.destroy();
	}
}

async function unpack(response: IncomingMessage, most = PAGE_MAX) {
	const packing = (response.headers['content-encoding'] ?? 'identity').trim().toLowerCase();
	let body: Readable = response;
	if (packing === 'br') body = response.pipe(createBrotliDecompress());
	else if (['gzip', 'x-gzip', 'deflate'].includes(packing)) body = response.pipe(createUnzip());
	else if (packing !== 'identity') throw new LinkError('type', 'packed in another way');
	// A pipe does not hand on what goes wrong in front of it.
	response.on('error', (error) => body.destroy(error));
	const chunks: Buffer[] = [];
	let size = 0;
	try {
		for await (const chunk of body) {
			size += chunk.length;
			// Leaving the loop ends the connection.
			if (size > most) throw new LinkError('size');
			chunks.push(chunk);
		}
	} catch (error) {
		throw unreachable(error);
	}
	return Buffer.concat(chunks);
}
