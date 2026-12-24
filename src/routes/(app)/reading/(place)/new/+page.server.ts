import { redirect } from '@sveltejs/kit';
import { findUnit } from '#lib/path.ts';
import { LENGTHS, SECTIONS } from '#lib/reading.ts';
import { listIdeas } from '#lib/server/reading/ideas.ts';
import { startText } from '#lib/server/reading/start.ts';
import { requireLearner } from '#lib/server/user.ts';
import { timeFor } from '#lib/server/works.ts';
import type { Actions, PageServerLoad } from './$types';

const IDEAS = 3;
const IDEA_MAX = 30;
/** They show that it can be a story, something true, or both. */
const ANYBODYS = ['A love story by the sea', 'How cheese is made', 'A famous robbery'];

/** `idea`: a title that stands on a cover, `unit`: the topic they are on. Otherwise they name one themselves. */
export const load: PageServerLoad = async ({ locals, url }) => {
	const learner = await requireLearner(locals);
	const title = url.searchParams.get('idea');
	const unit = findUnit(url.searchParams.get('unit'));
	const [ideas, takes] = await Promise.all([
		title === null ? null : listIdeas(learner),
		Promise.all(Object.values(LENGTHS).map((minutes) => timeFor('text', minutes)))
	]);
	const section = SECTIONS.find(({ kind }) => ideas?.[kind].some((one) => one.title === title));
	const idea = section && ideas?.[section.kind].find((one) => one.title === title);
	// Somebody has taken it, or there are others now.
	if (title !== null && !idea) redirect(303, '/reading');
	const interests = learner.interests.split(/[\n,;]/).map((one) => one.trim());
	const theirs = interests.filter((one) => one && one.length <= IDEA_MAX).slice(0, IDEAS - 1);
	return {
		idea: section && idea ? { ...idea, kind: section.kind, section: section.title } : null,
		unit: unit && { id: unit.id, title: unit.title, goal: unit.goal },
		examples: [...theirs, ...ANYBODYS].slice(0, IDEAS),
		/** How long each length is written, in seconds. */
		takes
	};
};

export const actions: Actions = { start: startText };
