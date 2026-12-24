// Has a text written, from wherever in the app that is asked for.
import { fail, redirect, type RequestEvent } from '@sveltejs/kit';
import { isDrawing } from '../../drawings.ts';
import { ABOUT_MAX, isEase, isKind, isLength } from '../../reading.ts';
import { field } from '../../validation.ts';
import { onlyOnce } from '../jobs.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '../limits.ts';
import { unitFor } from '../path.ts';
import { readForm } from '../request.ts';
import type { TextRequest } from '../schema.ts';
import { requireLearner } from '../user.ts';
import { dropIdea } from './ideas.ts';
import { addText, findText } from './store.ts';
import { setUsual, usualText } from './usual.ts';
import { startWriting, wishBehind } from './writer.ts';

/**
 * `idea`: a title from a cover, `about`: a topic in their words, `after`: the story to go on with.
 * Without any of these it is about the unit they are on. With `remember`, how long and how hard it is
 * counts for the next ones, too.
 */
export async function startText({ request, locals, cookies, url }: RequestEvent) {
	const learner = await requireLearner(locals);
	const { courseId, userId } = learner;
	const data = await readForm(request);
	const asked = field(data, 'unit');
	const idea = field(data, 'idea');
	const about = asked ? '' : (idea || field(data, 'about')).replace(/\s+/g, ' ').trim();
	if ([...about].length > ABOUT_MAX)
		return fail(400, { about, aboutError: `Use at most ${ABOUT_MAX} characters.` });
	if (field(data, 'of') === 'topic' && !about) return fail(400, { about, aboutError: 'Name a topic.' });
	if (!claudeLimit.hit(userId)) return fail(429, { about, error: TOO_MANY_REQUESTS });

	const usual = await usualText(cookies, courseId);
	const [length, ease] = [field(data, 'length'), field(data, 'ease')];
	const [form, picture] = [field(data, 'kind'), field(data, 'drawing')];
	const last = field(data, 'after');
	const before = last ? await findText(courseId, last) : null;
	const story = before && (await wishBehind(before));
	const after = story?.kind === 'story' ? before?.id : undefined;
	const drawing = isDrawing(picture) ? picture : after && story?.drawing;
	/** What they name themselves can be a story, an article or anything else. */
	const kind = isKind(form) ? form : about && !idea ? undefined : 'story';
	const wish: Extract<TextRequest, { about: string }> = {
		about,
		length: isLength(length) ? length : usual.length,
		ease: isEase(ease) ? ease : usual.ease,
		...(kind && { kind }),
		...(after && { after }),
		...(drawing && { drawing })
	};
	if (field(data, 'remember')) setUsual(cookies, url, { length: wish.length, ease: wish.ease ?? usual.ease });
	// What they ask for themselves says nothing about the unit they are on.
	const unit = after || (about && !idea) ? null : ((await unitFor(learner, asked))?.id ?? null);
	const id = await onlyOnce(`text ${courseId} ${unit} ${JSON.stringify(wish)}`, async () => {
		const id = await addText(courseId, wish, unit);
		startWriting({ id, courseId, request: wish, unit });
		return id;
	});
	if (idea) await dropIdea(courseId, idea);
	redirect(303, `/reading/${id}`);
}
