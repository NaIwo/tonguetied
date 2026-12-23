import { error } from '@sveltejs/kit';
import { requireLearner } from '#lib/server/user.ts';
import { findClip } from '#lib/server/listening/store.ts';
import { linesOf, spokenOf } from '#lib/server/listening/writer.ts';
import { answerWith } from '#lib/server/voice/answer.ts';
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
	// Asked for again every time, as a recording that failed halfway is written anew.
	const caching = 'private, no-cache';
	return answerWith(read, { userId: learner.userId, request, isKnown: true, caching });
};
