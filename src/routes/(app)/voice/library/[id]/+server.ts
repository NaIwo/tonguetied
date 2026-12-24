import { error } from '@sveltejs/kit';
import { isVoiceId } from '#lib/server/elevenlabs.ts';
import { voiceLimit } from '#lib/server/limits.ts';
import { requireUser } from '#lib/server/user.ts';
import { sampleOf } from '#lib/server/voice/library.ts';
import { partOf } from '#lib/server/voice/range.ts';
import type { RequestHandler } from './$types';

/** A sample of a voice that could be added. */
export const GET: RequestHandler = async ({ params, request, locals }) => {
	const { id: userId } = requireUser(locals);
	if (!isVoiceId(params.id)) error(404, 'Not Found');
	if (!voiceLimit.hit(userId)) error(429, 'Too Many Requests');
	const sample = sampleOf(userId, params.id);
	if (!sample) error(404, 'Not Found');
	const sound = await sample.catch((problem) => {
		console.error(`No sample of a voice: ${problem instanceof Error ? problem.message : 'failed'}`);
		error(503, 'Service Unavailable');
	});
	return partOf(sound, request, params.id, { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'private, max-age=1800' });
};
