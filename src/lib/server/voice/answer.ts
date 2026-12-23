import { error } from '@sveltejs/kit';
import type { Spoken } from '#lib/speech.ts';
import { partOf } from './range.ts';
import { soundOf } from './voice.ts';

/** Answers with the sound of a line. What has not been read before counts towards a limit, see limits.ts. */
export async function answerWith(line: Spoken, userId: string, request: Request, caching: string) {
	// A link on another page must not make anybody pay. Browsers say where they were asked, unless
	// the connection is not encrypted; then the cookie at least does not come from everywhere.
	const mayBuy = (request.headers.get('sec-fetch-site') ?? 'same-origin') === 'same-origin';
	const heard = await soundOf(userId, line, mayBuy);
	if (heard === 'busy') error(429, 'Too Many Requests');
	if (heard === 'silent') error(503, 'Service Unavailable');
	return partOf(heard.sound, request, heard.key, {
		'Content-Type': 'audio/mpeg',
		'Cache-Control': heard.isStandIn ? 'no-store' : caching
	});
}
