import { error } from '@sveltejs/kit';
import { VOICES } from '#lib/listening.ts';
import { PURPOSES } from '#lib/natural.ts';
import { isVoiceId } from '#lib/server/elevenlabs.ts';
import { partOf } from '#lib/server/voice/range.ts';
import { soundOf } from '#lib/server/voice/voice.ts';
import { requireUser } from '#lib/server/user.ts';
import { speakable, SPEECH_MAX, SPOKEN_LANGUAGES } from '#lib/speech.ts';
import type { RequestHandler } from './$types';

/** In seconds. The same address always sounds the same, until the voices themselves change. */
const KEEP = 30 * 24 * 60 * 60;

/** A line, read aloud. What has not been read before counts towards a limit, see limits.ts. */
export const GET: RequestHandler = async ({ params, url, request, locals }) => {
	const voice = VOICES.find((one) => one === params.voice);
	if (!voice || !SPOKEN_LANGUAGES.includes(params.language)) error(404, 'Not Found');
	const text = speakable(url.searchParams.get('text') ?? '');
	if (!text || text.length > SPEECH_MAX) error(400, 'Bad Request');

	const as = url.searchParams.get('as') ?? undefined;
	if (as !== undefined && !isVoiceId(as)) error(400, 'Bad Request');
	const purpose = PURPOSES.find((one) => one === url.searchParams.get('for'));

	// A link on another page must not make anybody pay. Browsers say where they were asked, unless
	// the connection is not encrypted; then the cookie at least does not come from everywhere.
	const mayBuy = (request.headers.get('sec-fetch-site') ?? 'same-origin') === 'same-origin';
	const line = { text, language: params.language, voice, as, purpose };
	const heard = await soundOf(requireUser(locals).id, line, mayBuy);
	if (heard === 'busy') error(429, 'Too Many Requests');
	if (heard === 'silent') error(503, 'Service Unavailable');
	return partOf(heard.sound, request, heard.key, {
		'Content-Type': 'audio/mpeg',
		'Cache-Control': heard.isStandIn ? 'no-store' : `private, max-age=${KEEP}, immutable`
	});
};
