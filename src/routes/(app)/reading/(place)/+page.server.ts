import { fail, redirect } from '@sveltejs/kit';
import { ABOUT_MAX, isEase, isKind, isLength, withoutMarks } from '#lib/reading.ts';
import { currentJob, hasJustFailed, onlyOnce } from '#lib/server/jobs.ts';
import { explainedIn } from '#lib/server/learner.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { unitFor } from '#lib/server/path.ts';
import { addText, findText, listTexts, unfinishedText } from '#lib/server/reading/store.ts';
import {
	dropIdea,
	ensureIdeas,
	getIdeas,
	ideasJob,
	renewIdeas,
	startWriting,
	wishBehind
} from '#lib/server/reading/writer.ts';
import { readForm } from '#lib/server/request.ts';
import { requireLearner } from '#lib/server/user.ts';
import { field } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

/** How far they are, if there is more than one page to it. */
const pageOf = ({ position, pages }: { position: number; pages: number }) =>
	pages > 1 ? `${position} of ${pages}` : '';

export const load: PageServerLoad = async ({ locals }) => {
	const learner = await requireLearner(locals);
	const { courseId } = learner;
	await ensureIdeas(learner);
	const [unit, open, texts, ideas] = await Promise.all([
		unitFor(learner),
		unfinishedText(courseId, new Date(0)),
		listTexts(courseId),
		getIdeas(courseId)
	]);
	return {
		open: open && {
			...{ href: `/reading/${open.id}`, title: open.title, detail: pageOf(open) }
		},
		unit: unit && { id: unit.id, title: unit.title },
		explainedIn: explainedIn(learner).code,
		level: learner.level,
		language: learner.learning.code,
		ideasJob: currentJob(ideasJob(courseId)),
		ideasFailed: hasJustFailed(ideasJob(courseId)),
		ideas,
		earlier: texts
			.filter(({ id }) => id !== open?.id)
			.map(({ id, title, opening, finishedAt, createdAt, ...text }) => ({
				...{ id, title, about: withoutMarks(opening), at: createdAt },
				detail: finishedAt ? '' : pageOf(text)
			}))
	};
};

export const actions: Actions = {
	/** Has other ideas thought of. */
	ideas: async ({ locals }) => {
		const learner = await requireLearner(locals);
		return (await renewIdeas(learner)) ? {} : fail(429, { error: TOO_MANY_REQUESTS });
	},

	start: async ({ request, locals }) => {
		const learner = await requireLearner(locals);
		const { courseId, userId } = learner;
		const data = await readForm(request);
		const asked = field(data, 'unit');
		const idea = field(data, 'idea');
		const about = asked ? '' : (idea || field(data, 'about')).replace(/\s+/g, ' ').trim();
		const given = field(data, 'length');
		const length = isLength(given) ? given : 'medium';
		const [form, effort] = [field(data, 'kind'), field(data, 'ease')];
		const kind = isKind(form) ? form : 'story';
		const ease = isEase(effort) ? effort : 'usual';
		const last = field(data, 'after');
		const before = last ? await findText(courseId, last) : null;
		const after = before && (await wishBehind(before))?.kind === 'story' ? before.id : undefined;
		if ([...about].length > ABOUT_MAX)
			return fail(400, { about, length, kind, ease, aboutError: `Use at most ${ABOUT_MAX} characters.` });
		if (!claudeLimit.hit(userId))
			return fail(429, { about, length, kind, ease, error: TOO_MANY_REQUESTS });
		if (idea) await dropIdea(courseId, idea);
		// What they ask for themselves says nothing about the unit they are on.
		const unit = after || (about && !idea) ? null : ((await unitFor(learner, asked))?.id ?? null);
		const wish = { about, length, kind, ease, ...(after && { after }) };
		const id = await onlyOnce(`text ${courseId} ${unit} ${JSON.stringify(wish)}`, async () => {
			const id = await addText(courseId, wish, unit);
			startWriting({ id, courseId, request: wish, unit });
			return id;
		});
		redirect(303, `/reading/${id}`);
	}
};
