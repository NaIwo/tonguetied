import { error } from '@sveltejs/kit';
import type { Spoken } from '#lib/speech.ts';
import { partOf } from './range.ts';
import { listenTo, soundOf } from './voice.ts';

type Asked = {
	userId: string;
	request: Request;
	/** Whether the address holds something that only a page of theirs can know. */
	isKnown: boolean;
	caching: string;
};

/** Answers with the sound of a line. What has not been read before counts towards a limit, see limits.ts. */
export async function answerWith(line: Spoken, { userId, request, isKnown, caching }: Asked) {
	// A link on another page must not make anybody pay. Browsers say where they were asked, unless
	// the connection is not encrypted.
	const site = request.headers.get('sec-fetch-site');
	const isOurs = site ? site === 'same-origin' : isKnown;
	// To find out when its words are said, a page asks for a sound once more.
	const mayBuy = isOurs && !request.headers.has('x-kept');
	// Safari asks for the first two bytes to find out how long all of it is.
	const isFromStart = ['bytes=0-', null].includes(request.headers.get('range'));
	const heard = await (isFromStart ? listenTo : soundOf)(userId, line, mayBuy);
	if (heard === 'busy') error(429, 'Too Many Requests');
	if (heard === 'silent') error(503, 'Service Unavailable');
	if ('flow' in heard)
		return new Response(heard.flow.read(), {
			headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': caching, ETag: `"${heard.key}"` }
		});
	return partOf(heard.sound, request, heard.key, {
		'Content-Type': 'audio/mpeg',
		'Cache-Control': heard.isStandIn ? 'no-store' : caching,
		...(heard.words && { 'X-Words': heard.words.map((start) => start.toFixed(2)).join(' ') })
	});
}
