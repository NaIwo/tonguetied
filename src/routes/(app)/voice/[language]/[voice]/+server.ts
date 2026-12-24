import { error } from '@sveltejs/kit';
import { VOICES } from '#lib/listening.ts';
import { isVoiceId } from '#lib/server/elevenlabs.ts';
import { answerWith } from '#lib/server/voice/answer.ts';
import { isOwnTag } from '#lib/server/voice/natural.ts';
import { requireUser } from '#lib/server/user.ts';
import { isTone, speakable, SPEECH_MAX, SPOKEN_LANGUAGES } from '#lib/speech.ts';
import type { RequestHandler } from './$types';

/** In seconds. The same address always sounds the same, until the voices themselves change. */
const KEEP = 30 * 24 * 60 * 60;

/** A line, read aloud. */
export const GET: RequestHandler = async ({ params, url, request, locals }) => {
	const voice = VOICES.find((one) => one === params.voice);
	if (!voice || !SPOKEN_LANGUAGES.includes(params.language)) error(404, 'Not Found');
	const text = speakable(url.searchParams.get('text') ?? '');
	if (!text || text.length > SPEECH_MAX) error(400, 'Bad Request');

	const as = url.searchParams.get('as') ?? undefined;
	if (as !== undefined && !isVoiceId(as)) error(400, 'Bad Request');

	const by = url.searchParams.get('by') ?? undefined;
	if (by !== undefined && !SPOKEN_LANGUAGES.includes(by)) error(400, 'Bad Request');

	const tone = url.searchParams.get('tone') ?? undefined;
	const at = url.searchParams.get('at') ?? '0';
	if (tone !== undefined && !isTone(tone)) error(400, 'Bad Request');
	if (!/^\d{1,3}$/.test(at) || Number(at) >= text.length) error(400, 'Bad Request');

	const line = {
		...{ text, language: params.language, voice },
		...(by && { by }),
		...(tone && { tone, toneAt: Number(at) }),
		...(url.searchParams.has('live') && { isLive: true }),
		...(as && { as, purpose: 'trial' as const })
	};
	const caching = `private, max-age=${KEEP}, immutable`;
	const userId = requireUser(locals).id;
	const isKnown = isOwnTag(url.searchParams.get('v') ?? '', userId);
	return answerWith(line, { userId, request, isKnown, caching });
};
