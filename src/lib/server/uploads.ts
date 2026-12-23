import type { RequestEvent } from '@sveltejs/kit';
import { RECORDING_BYTES } from '../wav.ts';

const MB = 1024 * 1024;

/** What comes along with a recording: its text, and what the browser writes around the two. */
const RECORDING_MAX = RECORDING_BYTES + 16 * 1024;

/** The actions that take files, and how much. The server itself takes up to BODY_SIZE_LIMIT. */
const UPLOADS: Record<string, { action?: string; max: number }> = {
	'/(app)/pronunciation': { max: RECORDING_MAX },
	'/(app)/say': { max: RECORDING_MAX },
	'/(app)/words/anki': { action: '/upload', max: 100 * MB },
	'/(app)/reading/own': { max: 50 * MB }
};

/** How long the body of this request may be if it has files in it, or null if none are expected. */
export function uploadMax({ route, url }: Pick<RequestEvent, 'route' | 'url'>) {
	const upload = UPLOADS[route.id ?? ''];
	// Of several actions in the address, SvelteKit runs the first.
	const action = [...url.searchParams.keys()].find((name) => name.startsWith('/'));
	return upload && action === upload.action ? upload.max : null;
}

export const BUSY = 'Other files are being read. Try again in a minute.';

/** Files are in memory from the moment they arrive until they have been read. */
const TOTAL_MAX = 400 * MB;
const held = new Map<string, { count: number; size: number }>();

/**
 * Counts files as being in memory until the function it returns is called. Null if there is no
 * room for them, or if this person, or this work of theirs, has too many already.
 */
export function holdFiles(key: string, size: number, atOnce = 1) {
	const all = [...held.values()].reduce((sum, one) => sum + one.size, 0);
	const own = held.get(key) ?? { count: 0, size: 0 };
	if (own.count >= atOnce || all + size > TOTAL_MAX) return null;
	held.set(key, { count: own.count + 1, size: own.size + size });
	return () => {
		const now = held.get(key);
		if (!now) return;
		if (now.count > 1) held.set(key, { count: now.count - 1, size: now.size - size });
		else held.delete(key);
	};
}

/** Who sends slower than this keeps the others waiting, and would not get through in time anyway. */
const SLOWEST = 20 * 1024;
const PATIENCE = 20_000;

/** The same request, given up when its body arrives too slowly. */
function impatient(request: Request, patience: number) {
	if (!request.body) return request;
	const started = Date.now();
	let received = 0;
	let timer: ReturnType<typeof setInterval>;
	const reader = request.body.getReader();
	const body = new ReadableStream<Uint8Array>({
		start(controller) {
			timer = setInterval(() => {
				const elapsed = Date.now() - started;
				if (elapsed < patience || received >= (elapsed / 1000) * SLOWEST) return;
				clearInterval(timer);
				controller.error(new Error('The upload was too slow'));
				void reader.cancel().catch(() => {});
			}, patience / 10);
		},
		async pull(controller) {
			try {
				const { done, value } = await reader.read();
				if (done) {
					clearInterval(timer);
					controller.close();
				} else {
					received += value.length;
					controller.enqueue(value);
				}
			} catch (error) {
				clearInterval(timer);
				controller.error(error);
			}
		},
		cancel(reason) {
			clearInterval(timer);
			return reader.cancel(reason);
		}
	});
	return new Request(request.url, {
		method: request.method,
		headers: request.headers,
		body,
		duplex: 'half'
	} as RequestInit);
}

/** Takes in the files of one person; null if they are at it already or there is no room. */
export async function takeUpload<T>(
	userId: string,
	request: Request,
	work: (request: Request) => Promise<T>,
	{ patience = PATIENCE, atOnce = 1 } = {}
): Promise<T | null> {
	const release = holdFiles(userId, Number(request.headers.get('content-length')) || 0, atOnce);
	if (!release) return null;
	try {
		return await work(impatient(request, patience));
	} finally {
		release();
	}
}
