// Talks to ElevenLabs with somebody's own key. Knows nothing about what it is for, what it may cost
// or who somebody is, see voice/natural.ts. Nothing is ever tried twice: it may have been paid for.
import { createHash } from 'node:crypto';

export type ElevenLabsFailure =
	/** Wrong, expired or taken back. */
	| 'key'
	/** The key is right but must not do this. */
	| 'permission'
	| 'credits'
	/** Too much at once, theirs or ours. */
	| 'busy'
	/** Not with this plan, or not with this voice. */
	| 'refused'
	| 'unreachable'
	| 'failed';

/** Only says what is known to hold neither the key nor what somebody has said. */
export class ElevenLabsError extends Error {
	failure: ElevenLabsFailure;
	/** It broke off after they had got the request, so they may have done the work. */
	mayBePaid: boolean;
	constructor(failure: ElevenLabsFailure, details: string, mayBePaid = false) {
		super(`ElevenLabs: ${failure}: ${details}`);
		this.failure = failure;
		this.mayBePaid = mayBePaid;
	}
}

/** https://elevenlabs.io/docs/eleven-api/resources/errors, and what it was called before. */
const CODES: Record<string, ElevenLabsFailure> = {
	invalid_api_key: 'key',
	missing_api_key: 'key',
	needs_authorization: 'key',
	missing_permissions: 'permission',
	insufficient_permissions: 'permission',
	insufficient_credits: 'credits',
	payment_required: 'credits',
	quota_exceeded: 'credits',
	daily_generation_limit_reached: 'credits',
	subscription_required: 'refused',
	feature_not_available: 'refused',
	voice_access_denied: 'refused',
	model_access_denied: 'refused',
	voice_not_found: 'refused',
	detected_unusual_activity: 'refused',
	service_unavailable: 'unreachable',
	maintenance: 'unreachable'
};
const STATUSES: Record<number, ElevenLabsFailure> = {
	401: 'key',
	402: 'credits',
	403: 'refused',
	404: 'refused',
	429: 'busy'
};

/** So that a mistake in the environment is the only way to send a key somewhere else. */
const address = () => process.env.ELEVENLABS_URL || 'https://api.elevenlabs.io';

/** Something else would end up in an error message about a wrong header. */
export const isKey = (text: string) => /^[\x21-\x7e]{16,256}$/.test(text);
export const isVoiceId = (text: string) => /^[A-Za-z0-9]{8,64}$/.test(text);

async function explain(response: Response) {
	const text = await response.text().catch(() => '');
	let detail: unknown;
	try {
		detail = JSON.parse(text.slice(0, 20_000)).detail;
	} catch {
		// Not from the service itself, but from something in between.
	}
	const { code, status } = (detail && typeof detail === 'object' ? detail : {}) as Record<string, unknown>;
	const names = [code, status].filter((name) => typeof name === 'string' && /^[a-z_]{1,60}$/.test(name)) as string[];
	const known = names.find((name) => Object.hasOwn(CODES, name));
	const failure = known
		? CODES[known]
		: (STATUSES[response.status] ?? (response.status >= 500 ? 'unreachable' : 'failed'));
	return new ElevenLabsError(failure ?? 'failed', [response.status, ...new Set(names)].join(' '));
}

type Call = { timeout: number; method?: string; body?: BodyInit; type?: string };

const NOT_SENT = new Set(['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'ENETUNREACH', 'EHOSTUNREACH', 'UND_ERR_CONNECT_TIMEOUT']);

async function call(key: string, path: string, { timeout, type, ...init }: Call) {
	if (!isKey(key)) throw new ElevenLabsError('key', 'not a key');
	const signal = AbortSignal.timeout(timeout);
	let response: Response;
	try {
		response = await fetch(address() + path, {
			...init,
			headers: { 'xi-api-key': key, ...(type && { 'Content-Type': type }) },
			// Wherever that would lead, the key must not go there.
			redirect: 'error',
			signal
		});
	} catch (error) {
		throw unreachable(error);
	}
	if (!response.ok) throw await explain(response);
	return response;
}

function unreachable(error: unknown) {
	if (error instanceof ElevenLabsError) return error;
	const { name = '', cause } = error instanceof Error ? error : ({} as Partial<Error>);
	const code = String(Object(cause).code ?? '');
	return new ElevenLabsError('unreachable', `${name} ${code}`.trim(), !NOT_SENT.has(code));
}

const json = async (response: Response): Promise<Record<string, unknown>> => {
	try {
		return Object(await response.json());
	} catch (error) {
		throw error instanceof SyntaxError ? new ElevenLabsError('failed', 'not JSON', true) : unreachable(error);
	}
};

/** The smallest plan allows two at once with the best model, and more of everything else. */
const AT_ONCE = 2;
const WAITING_MAX = 20;
const queues = new Map<string, { active: number; waiting: (() => void)[] }>();

/** Waits until there is room for one more with this key. Gives back what to call at the end. */
async function takeTurn(key: string, kind: 'speech' | 'hearing') {
	const name = createHash('sha256').update(`${kind}:${key}`).digest('hex');
	const queue = queues.get(name) ?? { active: 0, waiting: [] };
	queues.set(name, queue);
	if (queue.active >= AT_ONCE) {
		if (queue.waiting.length >= WAITING_MAX) throw new ElevenLabsError('busy', 'too many waiting');
		await new Promise<void>((resolve) => queue.waiting.push(resolve));
	} else queue.active++;
	let isOver = false;
	return () => {
		if (isOver) return;
		isOver = true;
		const next = queue.waiting.shift();
		if (next) return next();
		if (!--queue.active) queues.delete(name);
	};
}

export type AccountVoice = {
	id: string;
	name: string;
	gender: 'female' | 'male' | null;
	/** The language of the person it was made from, such as "en". */
	language: string;
	/** Languages somebody has checked it in. */
	verified: string[];
	/** One of those that are taken away at the end of 2026, or that are on their way out. */
	isLeaving: boolean;
};

const PAGES = 5;
const text = (value: unknown) => (typeof value === 'string' ? value : '');
const list = (value: unknown): Record<string, unknown>[] =>
	Array.isArray(value) ? value.filter((one) => one && typeof one === 'object') : [];

/** The voices in somebody's account. Those that cost more than usual are left out. */
export async function listVoices(key: string): Promise<AccountVoice[]> {
	const voices: AccountVoice[] = [];
	let next = '';
	for (let page = 0; page < PAGES; page++) {
		const query = new URLSearchParams({
			...{ page_size: '100', include_custom_rates: 'false', include_total_count: 'false' },
			...(next && { next_page_token: next })
		});
		const answer = await json(await call(key, `/v2/voices?${query}`, { timeout: 8000 }));
		for (const one of list(answer.voices)) {
			const id = text(one.voice_id);
			if (!isVoiceId(id)) continue;
			const labels = Object(one.labels);
			const gender = text(labels.gender).toLowerCase();
			voices.push({
				id,
				name: text(one.name).slice(0, 80) || id,
				gender: gender === 'female' || gender === 'male' ? gender : null,
				language: text(labels.language).toLowerCase(),
				verified: [...new Set(list(one.verified_languages).map(({ language }) => text(language).toLowerCase()))],
				isLeaving: one.category === 'premade' || one.is_legacy === true || Boolean(Object(one.sharing).disable_at_unix)
			});
		}
		next = answer.has_more ? text(answer.next_page_token) : '';
		if (!next) break;
	}
	return voices;
}

/** One of the library, which people have made for others. What it says about itself is by strangers. */
export type LibraryVoice = {
	id: string;
	/** Who has made it, as the library calls them. */
	owner: string;
	name: string;
	gender: 'female' | 'male';
	language: string;
	/** "calm, standard" */
	about: string;
	/** One hears where in the country they are from. */
	isRegional: boolean;
	/** Where a sample is. That is somewhere else, and the key must not go there. */
	preview: URL;
};

const isOwnerId = (text: string) => /^[A-Za-z0-9]{8,128}$/.test(text);
const wordOf = (value: unknown) => text(value).replaceAll('_', ' ').replace(/\s+/g, ' ').trim().slice(0, 30);

/** Whether that is where the voices come from, so that it is as safe as they are. */
export const isElevenLabs = (url: URL) => url.origin === new URL(address()).origin;

/**
 * What the library has in a language, by people who speak it at home, the most used ones first. Costs nothing.
 * https://elevenlabs.io/docs/api-reference/voices/voice-library/get-shared
 */
export async function listLibrary(
	key: string,
	{ language, gender }: Pick<LibraryVoice, 'language' | 'gender'>
): Promise<LibraryVoice[]> {
	const query = new URLSearchParams({
		...{ page_size: '30', language, gender, sort: 'usage_character_count_1y', include_custom_rates: 'false' }
	});
	const answer = await json(await call(key, `/v1/shared-voices?${query}`, { timeout: 8000 }));
	return list(answer.voices).flatMap((one): LibraryVoice[] => {
		const [id, owner, preview] = [text(one.voice_id), text(one.public_owner_id), URL.parse(text(one.preview_url))];
		if (!isVoiceId(id) || !isOwnerId(owner) || !preview) return [];
		if (preview.protocol !== 'https:' && !isElevenLabs(preview)) return [];
		// Whatever it was asked for, and nothing that costs more than usual or cannot be had.
		const isOurs = text(one.language).toLowerCase() === language && text(one.gender).toLowerCase() === gender;
		const isDear = Number(one.rate ?? 1) > 1 || typeof one.fiat_rate === 'number';
		if (!isOurs || isDear || one.is_added_by_user === true || one.add_blocked_reason) return [];
		const about = [wordOf(one.descriptive), wordOf(one.accent)].filter(Boolean).join(', ');
		const isRegional = !['', 'standard'].includes(text(one.accent).toLowerCase());
		return [{ id, owner, name: text(one.name).trim().slice(0, 80) || id, gender, language, about, isRegional, preview }];
	});
}

/** Puts a voice of the library into the account, and gives its id there. */
export async function addVoice(key: string, { owner, id, name }: Pick<LibraryVoice, 'owner' | 'id' | 'name'>) {
	const answer = await json(
		await call(key, `/v1/voices/add/${encodeURIComponent(owner)}/${encodeURIComponent(id)}`, {
			method: 'POST',
			type: 'application/json',
			body: JSON.stringify({ new_name: name }),
			timeout: 15_000
		})
	);
	const added = text(answer.voice_id);
	return isVoiceId(added) ? added : id;
}

export type Speech = { text: string; language: string; voice: string; model: string };

/** Reads a text aloud, as an MP3. It is paid for as soon as there is an answer. */
export async function speak(key: string, { text, language, voice, model }: Speech) {
	const leave = await takeTurn(key, 'speech');
	try {
		const query = new URLSearchParams({ output_format: 'mp3_44100_96' });
		const response = await call(key, `/v1/text-to-speech/${encodeURIComponent(voice)}/stream?${query}`, {
			method: 'POST',
			type: 'application/json',
			body: JSON.stringify({ text, model_id: model, language_code: language }),
			timeout: 60_000
		});
		if (!response.body) throw new ElevenLabsError('failed', 'no sound', true);
		return whileReading(response.body, leave);
	} catch (error) {
		leave();
		throw error;
	}
}

export type Timed = {
	sound: Buffer;
	/** The characters that were read, and when each of them begins, in seconds. Empty if nobody knows. */
	characters: string[];
	starts: number[];
};

/** The same with the time of every character. Not every model can tell. */
export async function speakWithTimes(key: string, { text: words, language, voice, model }: Speech): Promise<Timed> {
	const leave = await takeTurn(key, 'speech');
	try {
		const query = new URLSearchParams({ output_format: 'mp3_44100_96' });
		const answer = await json(
			await call(key, `/v1/text-to-speech/${encodeURIComponent(voice)}/with-timestamps?${query}`, {
				method: 'POST',
				type: 'application/json',
				body: JSON.stringify({ text: words, model_id: model, language_code: language }),
				timeout: 60_000
			})
		);
		const { characters, character_start_times_seconds: starts } = Object(answer.alignment);
		const isKnown =
			Array.isArray(characters) &&
			Array.isArray(starts) &&
			starts.length === characters.length &&
			characters.every((one) => typeof one === 'string') &&
			starts.every(Number.isFinite);
		return { sound: Buffer.from(text(answer.audio_base64), 'base64'), ...(isKnown ? { characters, starts } : { characters: [], starts: [] }) };
	} finally {
		leave();
	}
}

/** The same bytes, and a call once they have all been read or nobody wants them any more. */
function whileReading(body: ReadableStream<Uint8Array>, onEnd: () => void) {
	const reader = body.getReader();
	return new ReadableStream<Uint8Array>({
		async pull(controller) {
			try {
				const { done, value } = await reader.read();
				if (!done) return controller.enqueue(value);
				controller.close();
			} catch (error) {
				controller.error(unreachable(error));
			}
			onEnd();
		},
		async cancel(reason) {
			onEnd();
			await reader.cancel(reason);
		}
	});
}

export type HeardWord = {
	text: string;
	/** In seconds from the beginning. */
	start: number;
	end: number;
	/** 0 is as sure as can be, and it gets less from there. */
	logprob: number;
};
export type Transcript = { text: string; words: HeardWord[]; seconds: number };

/** Writes down a recording as it was said, with false starts. It is not kept anywhere here. */
export async function hear(
	key: string,
	{ audio, language, model }: { audio: Blob; language: string; model: string }
): Promise<Transcript> {
	const leave = await takeTurn(key, 'hearing');
	try {
		const body = new FormData();
		const fields = {
			...{ model_id: model, language_code: language, timestamps_granularity: 'word' },
			...{ tag_audio_events: 'false', no_verbatim: 'false', diarize: 'false', numbers_format: 'words' }
		};
		for (const [name, value] of Object.entries(fields)) body.set(name, value);
		body.set('file', audio, 'recording');
		const answer = await json(await call(key, '/v1/speech-to-text', { method: 'POST', body, timeout: 60_000 }));
		const words = list(answer.words).flatMap(({ type, text: word, start, end, logprob }) =>
			type === 'word' ? [{ text: text(word), start: Number(start), end: Number(end), logprob: Number(logprob) }] : []
		);
		return {
			text: text(answer.text).trim(),
			words,
			seconds: Number(answer.audio_duration_secs) || words.at(-1)?.end || 0
		};
	} finally {
		leave();
	}
}

/** In credits. One is a character with the best model. */
export type Balance = { left: number; of: number; renewsAt: Date | null };

/** Null when the key may not know that, which does not make it a bad key. */
export async function getBalance(key: string): Promise<Balance | null> {
	try {
		const answer = await json(await call(key, '/v1/user/subscription', { timeout: 8000 }));
		const { character_count: used, character_limit: of, next_character_count_reset_unix: renews } = answer;
		if (typeof used !== 'number' || typeof of !== 'number') return null;
		return {
			left: Math.max(0, of - used),
			of,
			renewsAt: typeof renews === 'number' ? new Date(renews * 1000) : null
		};
	} catch (error) {
		if (error instanceof ElevenLabsError) return null;
		throw error;
	}
}
