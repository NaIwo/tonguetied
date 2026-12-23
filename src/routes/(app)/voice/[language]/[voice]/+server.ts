import { error } from '@sveltejs/kit';
import { VOICES } from '#lib/listening.ts';
import { partOf } from '#lib/server/voice/range.ts';
import { keyOf, soundOf } from '#lib/server/voice/voice.ts';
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

	const line = { text, language: params.language, voice };
	const sound = await soundOf(requireUser(locals).id, line);
	if (sound === 'busy') error(429, 'Too Many Requests');
	if (sound === 'silent') error(503, 'Service Unavailable');
	return partOf(sound, request, keyOf(line), {
		'Content-Type': 'audio/mpeg',
		'Cache-Control': `private, max-age=${KEEP}, immutable`
	});
};
