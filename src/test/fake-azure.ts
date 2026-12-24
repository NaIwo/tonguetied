#!/usr/bin/env node
// Stands in for the speech service of Azure in tests. It hears whatever it is told to, by default the
// text itself. What a key can do is in its name, such as "quota". On its own it takes a port.
import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { buffer } from 'node:stream/consumers';

/** A key as Azure makes them, for people with this trouble. */
export const azureKey = (trouble = 'good') => `test${trouble}`.padEnd(32, '0');

const ERRORS: Record<string, [status: number, body: string]> = {
	unknown: [401, '{"error":{"code":"401","message":"Access denied due to invalid subscription key"}}'],
	region: [401, '{"error":{"code":"401","message":"wrong API endpoint"}}'],
	quota: [403, '{"error":{"code":"403","message":"Out of call volume quota. It will be replenished in 9 days."}}'],
	busy: [429, '{"error":{"code":"429","message":"Too many requests"}}'],
	broken: [500, 'oh no']
};

/** What is wrong with a word. A number is its score, each of the sounds has its own. */
export type Trouble = {
	error?: 'Omission' | 'Insertion' | 'Mispronunciation';
	score?: number;
	sounds?: { name?: string; score: number; heard?: string }[];
};
type Said = { word: string } & Trouble;
export type Asked = {
	key: string;
	language: string;
	bytes: number;
	wanted: Record<string, unknown>;
};

/** As the service writes it, for words that were said one after another. */
export function answerWith(said: Said[], more: object = {}) {
	const words = said.map(({ word, error = 'None', score = 95, sounds = [{ score: 95 }] }, index) => ({
		...{ Word: word, ErrorType: error, AccuracyScore: score },
		...(error !== 'Omission' && {
			...{ Offset: index * 5_000_000, Duration: 4_000_000 },
			Phonemes: sounds.map(({ name = '', score, heard = name }) => ({
				...{ Phoneme: name, AccuracyScore: score },
				...(name && { NBestPhonemes: [{ Phoneme: name, Score: score }, { Phoneme: heard, Score: 100 }] })
			}))
		})
	}));
	const best = { Confidence: 0.9, Display: '', AccuracyScore: 80, PronScore: 80, Words: words };
	return { RecognitionStatus: 'Success', Offset: 0, Duration: 0, SNR: 35, NBest: [best], ...more };
}

const wordsOf = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) ?? [];

export async function startFakeAzure(port = 0) {
	const asked: Asked[] = [];
	const fake = {
		asked,
		/** Words that are in trouble whenever they are in a text. */
		troubles: {} as Record<string, Trouble>,
		/** The whole answer, instead of one made from the text. */
		answer: null as null | object | string,
		/** Nothing is answered before this is over. */
		until: Promise.resolve() as Promise<unknown>,
		/** Keys that were taken back. */
		revoked: new Set<string>(),
		most: 0,
		url: '',
		close: () => {
			server.closeAllConnections();
			return new Promise((resolve) => server.close(resolve));
		}
	};
	let atOnce = 0;

	async function reply(request: IncomingMessage): Promise<[number, string]> {
		const body = await buffer(request);
		const key = String(request.headers['ocp-apim-subscription-key'] ?? '');
		const trouble = Object.entries(ERRORS).find(([name]) => key.startsWith(`test${name}`));
		const { pathname, searchParams } = new URL(request.url ?? '/', 'http://x');
		if (!key.startsWith('test') || fake.revoked.has(key)) return ERRORS.unknown as [number, string];
		if (pathname === '/sts/v1.0/issueToken')
			// Whether there is anything left is only known once something is asked for.
			return trouble?.[1][0] === 401 ? trouble[1] : [200, 'token'];
		if (pathname !== '/speech/recognition/conversation/cognitiveservices/v1') return [404, ''];
		const header = Buffer.from(String(request.headers['pronunciation-assessment']), 'base64');
		const wanted = JSON.parse(header.toString());
		asked.push({ key, language: searchParams.get('language') ?? '', bytes: body.length, wanted });
		await fake.until;
		if (trouble) return trouble[1];
		const answer =
			fake.answer ??
			answerWith(wordsOf(wanted.ReferenceText).map((word) => ({ word, ...fake.troubles[word] })));
		return [200, typeof answer === 'string' ? answer : JSON.stringify(answer)];
	}

	const server = createServer(async (request, response) => {
		fake.most = Math.max(fake.most, ++atOnce);
		const [status, body] = await reply(request);
		atOnce--;
		response.writeHead(status, { 'Content-Type': 'application/json' }).end(body);
	});
	await new Promise<void>((resolve) => server.listen(port, '127.0.0.1', resolve));
	fake.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
	return fake;
}

if (import.meta.main) {
	const { troubles } = await startFakeAzure(Number(process.argv[2]));
	// For trying out what happens then.
	const [fine, off] = [{ score: 95 }, { score: 10 }];
	const named = (names: string, wrong: string, heard: string) =>
		names.split(' ').map((name) => (name === wrong ? { name, score: 10, heard } : { name, score: 95 }));
	troubles.está = { score: 30, sounds: [fine, off, fine, fine] };
	troubles.calle = { score: 30, sounds: [fine, fine, off, fine] };
	troubles.sabo = { score: 30, sounds: [fine, off, fine, fine] };
	// Only whoever asks about "guitara" finds out.
	troubles.guitarra = { score: 80 };
	troubles.think = { score: 30, sounds: named('θ ɪ ŋ k', 'θ', 'f') };
	troubles.sheep = { score: 30, sounds: named('ʃ i p', 'i', 'ɪ') };
}
