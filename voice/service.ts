// The service around the model: who may ask for what, one line after another, and whether it is well.
import { createServer, type IncomingMessage } from 'node:http';

export const VOICES = ['woman', 'man', 'other-woman', 'other-man'] as const;
export const LANGUAGES = ['en', 'es', 'de', 'fr', 'it', 'pl'];
const TEXT_MAX = 1000;
const WAITING_MAX = 20;
/** Nothing that is still at work takes longer for a part of a line, not even on a slow computer. */
const STUCK_AFTER = 60_000;

export type Wanted = { language: string; voice: (typeof VOICES)[number]; text: string };

/** What is said in one go stands on a line of its own. The app knows where, see `voice/parts.ts` there. */
export const partsOf = (text: string) => text.split('\n').filter((part) => part.trim());

type Options = {
	/** Makes the sound. Says so with every part it has finished. */
	speak: (wanted: Wanted, onPart: () => void) => Promise<Uint8Array>;
	/** It has not moved for twice as long as it may. Nothing but a new start helps then. */
	onStuck: () => void;
	stuckAfter?: number;
};

async function read(request: IncomingMessage): Promise<Wanted | null> {
	const chunks: Buffer[] = [];
	let size = 0;
	for await (const chunk of request) {
		size += chunk.length;
		if (size > 16 * 1024) return null;
		chunks.push(chunk);
	}
	try {
		const { language, voice, text } = JSON.parse(Buffer.concat(chunks).toString());
		if (!VOICES.includes(voice) || !LANGUAGES.includes(language)) return null;
		if (typeof text !== 'string' || !text.trim() || text.length > TEXT_MAX) return null;
		return { language, voice, text };
	} catch {
		return null;
	}
}

export function createService({ speak, onStuck, stuckAfter = STUCK_AFTER }: Options) {
	let waiting = 0;
	let last: Promise<unknown> = Promise.resolve();
	/** One after another: two at once would take longer than both in a row, and twice the memory. */
	function inTurn<T>(work: () => Promise<T>) {
		waiting++;
		const result = last.then(work).finally(() => waiting--);
		last = result.catch(() => {});
		return result;
	}

	let isStuck = false;
	/** Watches one line. Whoever waits for it is told, but the model cannot be interrupted. */
	async function watched(wanted: Wanted, onLate: () => void) {
		let timers: NodeJS.Timeout[] = [];
		const stop = () => timers.forEach(clearTimeout);
		const start = () => {
			stop();
			isStuck = false;
			const late = () => {
				isStuck = true;
				console.error('Stuck');
				onLate();
			};
			timers = [setTimeout(late, stuckAfter), setTimeout(onStuck, stuckAfter * 2)];
		};
		start();
		try {
			return await speak(wanted, start);
		} finally {
			stop();
			isStuck = false;
		}
	}

	return createServer(async (request, response) => {
		const refuse = (status: number) => {
			if (!response.headersSent) response.writeHead(status).end();
		};
		if (request.url === '/health') return refuse(isStuck ? 503 : 200);
		if (request.method !== 'POST' || request.url !== '/speak') return refuse(404);
		try {
			const wanted = await read(request);
			if (!wanted) return refuse(400);
			if (isStuck || waiting >= WAITING_MAX) return refuse(503);
			// Whoever asked may have left in the meantime.
			const sound = await inTurn(async () => (response.closed ? null : watched(wanted, () => refuse(504))));
			if (sound && !response.headersSent)
				response.writeHead(200, { 'Content-Type': 'audio/mpeg' }).end(sound);
		} catch (error) {
			// Without the text: it is somebody's own.
			console.error(error instanceof Error ? error.message : 'Unknown error');
			refuse(500);
		}
	});
}
