import { error } from '@sveltejs/kit';
import { requireLearner } from '#lib/server/user.ts';
import { findClip } from '#lib/server/listening/store.ts';
import { linesOf, spokenOf } from '#lib/server/listening/writer.ts';
import { partOf } from '#lib/server/voice/range.ts';
import { keyOf, soundOf } from '#lib/server/voice/voice.ts';
import { speakable } from '#lib/speech.ts';
import type { RequestHandler } from './$types';

/** A line of a recording by its number, as its words would be the answer to an exercise. */
export const GET: RequestHandler = async ({ locals, params, request }) => {
	const learner = await requireLearner(locals);
	const clip = await findClip(learner.courseId, params.clip);
	const line = clip && /^\d+$/.test(params.line) && (await linesOf(clip))[Number(params.line)];
	if (!line) error(404, 'Not Found');
	const spoken = spokenOf(line, learner.learning.code);
	const read = { ...spoken, text: speakable(spoken.text) };
	const sound = await soundOf(learner.userId, read);
	if (sound === 'busy') error(429, 'Too Many Requests');
	if (sound === 'silent') error(503, 'Service Unavailable');
	// Asked for again every time, as a recording that failed halfway is written anew.
	return partOf(sound, request, keyOf(read), {
		'Content-Type': 'audio/mpeg',
		'Cache-Control': 'private, no-cache'
	});
};
