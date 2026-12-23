import { error, json } from '@sveltejs/kit';
import { SAID_MAX, type Judgement } from '#lib/pronunciation.ts';
import { explained } from '#lib/server/ear/explain.ts';
import { judge } from '#lib/server/ear/judge.ts';
import { mixUpsIn } from '#lib/server/ear/mix-ups.ts';
import { rememberSaid } from '#lib/server/learner.ts';
import { judgeLimit } from '#lib/server/limits.ts';
import { readForm } from '#lib/server/request.ts';
import { takeUpload } from '#lib/server/uploads.ts';
import { requireLearner } from '#lib/server/user.ts';
import { field } from '#lib/validation.ts';
import type { RequestHandler } from './$types';

/** Listens to how somebody says a text in the language they learn. The recording is not kept. */
export const POST: RequestHandler = async ({ request, locals }) => {
	const learner = await requireLearner(locals);
	const { userId, courseId, learning } = learner;
	const busy: Judgement = { kind: 'unheard', why: 'busy' };
	if (!judgeLimit.hit(userId)) return json(busy);
	const judgement = await takeUpload(userId, request, async (request): Promise<Judgement> => {
		const data = await readForm(request);
		const text = field(data, 'text');
		const file = data.get('recording');
		if (!(file instanceof File) || !text.trim() || text.length > SAID_MAX) error(400, 'Bad Request');
		const recording = new Uint8Array(await file.arrayBuffer());
		const mixUps = () => mixUpsIn(learner, text);
		const heard = await judge(userId, { language: learning.code, text, recording, mixUps });
		const said = await rememberSaid(courseId, text, heard);
		return said.kind === 'heard' ? { ...said, words: await explained(learner, said.words) } : said;
	});
	return json(judgement ?? busy);
};
