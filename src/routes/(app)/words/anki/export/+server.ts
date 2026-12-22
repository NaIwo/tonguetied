import { redirect } from '@sveltejs/kit';
import { clockFor } from '#lib/server/day.ts';
import { ankiLimit } from '#lib/server/limits.ts';
import { readForm } from '#lib/server/request.ts';
import { requireLearner } from '#lib/server/user.ts';
import { exportWords, WHICH } from '#lib/server/words/export.ts';
import { getLimits } from '#lib/server/words/reviews.ts';
import { field } from '#lib/validation.ts';
import type { RequestHandler } from './$types';

const DECK_MAX = 200;

export const POST: RequestHandler = async ({ request, locals, cookies }) => {
	const learner = await requireLearner(locals);
	const data = await readForm(request);
	if (!ankiLimit.hit(learner.userId)) redirect(303, '/words/anki?busy');
	const clock = clockFor(cookies);
	const { cardDesign, retention } = await getLimits(learner.userId);
	const deck = field(data, 'deck')
		.replace(/[\p{Cc}"]/gu, '')
		.split('::')
		.map((part) => part.trim())
		.filter(Boolean)
		.join('::')
		.slice(0, DECK_MAX)
		.toWellFormed();
	const exported = await exportWords(
		learner,
		{
			which: WHICH.find((one) => one === field(data, 'which')) ?? 'changed',
			deck: deck || `Tonguetied::${learner.learning.name}`,
			progress: data.has('progress'),
			design: cardDesign,
			retention
		},
		clock
	);
	if (!exported) redirect(303, '/words/anki?nothing');
	const day = new Date(clock.now.getTime() + clock.utcOffset * 60_000).toISOString().slice(0, 10);
	return new Response(exported.file as Uint8Array<ArrayBuffer>, {
		headers: {
			'Content-Type': 'application/octet-stream',
			'Content-Length': String(exported.file.length),
			'Content-Disposition': `attachment; filename="tonguetied-${learner.learning.code}-${day}.apkg"`
		}
	});
};
