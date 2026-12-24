#!/usr/bin/env node
// Stands in for ElevenLabs in tests. Its sounds are silent but have the text in them. What a key can
// do is in its name, such as "sk_test_no_credits". On its own it takes a port.
import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { buffer } from 'node:stream/consumers';
import { soundOf } from './fake-voice.ts';

export const GOOD_KEY = 'sk_test_0123456789abcdef';

type Said = { key: string; voice: string; text: string; model: string; language: string };

const voice = (id: string, name: string, gender: string, language: string, more = {}) => ({
	...{ voice_id: `${id}0000000000`, name, category: 'professional', labels: { gender, language } },
	...{ verified_languages: [], is_legacy: false, ...more }
});
const inSpanish = { verified_languages: [{ language: 'es', model_id: 'eleven_v4' }] };
export const VOICES = [
	voice('Rachel', 'Rachel', 'female', 'en', { category: 'premade' }),
	voice('Adam', 'Adam', 'male', 'en', inSpanish),
	voice('Lucia', 'Lucía', 'female', 'es'),
	voice('Marta', 'Marta', 'female', 'en', inSpanish),
	voice('Pablo', 'Pablo', 'male', 'es'),
	voice('River', 'River', 'neutral', 'en')
];

const ERRORS: Record<string, [status: number, code: string]> = {
	unknown: [401, 'invalid_api_key'],
	no_reading: [403, 'insufficient_permissions'],
	no_credits: [402, 'insufficient_credits'],
	old_credits: [401, 'quota_exceeded'],
	free: [403, 'voice_access_denied'],
	busy: [429, 'concurrent_limit_exceeded'],
	broken: [500, 'internal_error']
};

export async function startFakeElevenLabs(port = 0) {
	const said: Said[] = [];
	const fake = {
		said,
		voices: VOICES as object[],
		/** Every request, in order. */
		asked: [] as string[],
		/** Fields of what was given to be written down. */
		heard: [] as Record<string, string>[],
		/** What is understood of every recording. */
		transcript: 'Yo sabo',
		/** Whether it says when it says what. */
		tellsTimes: true,
		/** Nothing is read aloud, written down or told about voices before this is over. */
		until: Promise.resolve() as Promise<unknown>,
		/** The second half of a sound comes after this, or never if it fails. */
		rest: Promise.resolve() as Promise<unknown>,
		most: 0,
		url: '',
		close: () => {
			server.closeAllConnections();
			return new Promise((resolve) => server.close(resolve));
		}
	};
	let atOnce = 0;

	async function answer(request: IncomingMessage): Promise<[number, unknown]> {
		const key = String(request.headers['xi-api-key'] ?? '');
		const { pathname } = new URL(request.url ?? '/', 'http://x');
		fake.asked.push(`${request.method} ${pathname}`);
		const body = await buffer(request);
		const refuse = ([status, code]: [number, string]): [number, unknown] => [
			status,
			// Repeats the key, as somebody might.
			{ detail: { type: 'error', code, status: code, message: `Something about ${key}` } }
		];
		const trouble = Object.entries(ERRORS).find(([name]) => key.includes(name));
		if (!key.startsWith('sk_test_') || trouble?.[0] === 'unknown') return refuse([401, 'invalid_api_key']);

		if (pathname === '/v2/voices') {
			await fake.until;
			if (key.includes('no_voices')) return refuse([401, 'missing_permissions']);
			return [200, { voices: key.includes('empty') ? [] : fake.voices, has_more: false }];
		}
		if (pathname === '/v1/user/subscription') {
			if (key.includes('no_balance')) return refuse([401, 'missing_permissions']);
			return [200, { character_count: 1800, character_limit: 10_000, next_character_count_reset_unix: 1_800_000_000 }];
		}
		const [, id = '', way] = /^\/v1\/text-to-speech\/(\w+)\/(stream|with-timestamps)$/.exec(pathname) ?? [];
		if (id) {
			if (way !== 'stream' && !fake.tellsTimes) return refuse([422, 'unsupported_model']);
			const { text, model_id: model, language_code: language } = JSON.parse(body.toString());
			said.push({ key, voice: id, text, model, language });
			await fake.until;
			if (trouble) return refuse(trouble[1]);
			const sound = text.includes('nothing') ? Buffer.alloc(0) : soundOf(`${id.replace(/0+$/, '')}: ${text}`);
			if (way === 'stream') return [200, sound];
			const characters = [...text];
			const alignment = {
				characters,
				// Ten characters in a second.
				character_start_times_seconds: characters.map((_, index) => index / 10),
				character_end_times_seconds: characters.map((_, index) => (index + 1) / 10)
			};
			return [200, { audio_base64: sound.toString('base64'), alignment, normalized_alignment: null }];
		}
		if (pathname === '/v1/speech-to-text') {
			const form = await new Response(new Uint8Array(body), {
				headers: { 'Content-Type': String(request.headers['content-type']) }
			}).formData();
			fake.heard.push(
				Object.fromEntries([...form].map(([name, value]) => [name, typeof value === 'string' ? value : `${value.size} bytes`]))
			);
			await fake.until;
			if (trouble) return refuse(trouble[1]);
			const word = (text: string, start: number, type = 'word') => ({ text, type, start, end: start + 0.4, logprob: -0.1 });
			const words = fake.transcript
				.split(/( )/)
				.map((part, at) => word(part, 0.2 + at * 0.25, part === ' ' ? 'spacing' : 'word'));
			return [200, { language_code: 'spa', language_probability: 1, text: fake.transcript, words, audio_duration_secs: 1.5 }];
		}
		return refuse([404, 'not_found']);
	}

	const server = createServer(async (request, response) => {
		fake.most = Math.max(fake.most, ++atOnce);
		const [status, body] = await answer(request);
		atOnce--;
		if (Buffer.isBuffer(body)) {
			const half = body.length >> 1;
			response.writeHead(status, { 'Content-Type': 'audio/mpeg' }).write(body.subarray(0, half));
			return fake.rest.then(
				() => response.end(body.subarray(half)),
				() => response.destroy()
			);
		}
		response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
	});
	await new Promise<void>((resolve) => server.listen(port, '127.0.0.1', resolve));
	fake.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
	return fake;
}

if (import.meta.main) await startFakeElevenLabs(Number(process.argv[2]));
