// Starts a recording, from wherever in the app that is asked for.
import { fail, redirect, type RequestEvent } from '@sveltejs/kit';
import { ABOUT_MAX } from '../../exercises/types.ts';
import { CLIP_FORMS, CLIP_LENGTHS } from '../../listening.ts';
import { field } from '../../validation.ts';
import { onlyOnce } from '../jobs.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '../limits.ts';
import { unitFor } from '../path.ts';
import { readForm } from '../request.ts';
import { requireLearner } from '../user.ts';
import { askForClip } from './writer.ts';

/**
 * `about`: a topic in their words, when `of` says that there has to be one. Otherwise it is about the
 * `unit` or the one they are on. `form` and `length` are for those who want to choose.
 */
export async function startListening({ request, locals }: RequestEvent) {
	const learner = await requireLearner(locals);
	const data = await readForm(request);
	const about = field(data, 'about').replace(/\s+/g, ' ').trim();
	if ([...about].length > ABOUT_MAX)
		return fail(400, { about, aboutError: `Use at most ${ABOUT_MAX} characters.` });
	if (field(data, 'of') === 'topic' && !about)
		return fail(400, { about, aboutError: 'Say what it should be about.' });
	if (!claudeLimit.hit(learner.userId)) return fail(429, { about, error: TOO_MANY_REQUESTS });
	const unit = about ? null : await unitFor(learner, field(data, 'unit'));
	const wish = {
		...{ about, unit: unit?.id ?? null },
		form: CLIP_FORMS.find((one) => one === field(data, 'form')) ?? null,
		minutes: CLIP_LENGTHS.find((one) => String(one) === field(data, 'length'))
	};
	const id = await onlyOnce(`clip ${learner.courseId} ${JSON.stringify(wish)}`, () =>
		askForClip(learner, wish)
	);
	redirect(303, `/listening/${id}`);
}
