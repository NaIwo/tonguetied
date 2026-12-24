import { findUnit } from '#lib/path.ts';
import { ABOUT_MAX, LENGTHS, SECTIONS } from '#lib/reading.ts';
import { oursFor } from '#lib/server/reading/covers.ts';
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
	/** While they looked at the covers, others may have come in place of ours. */
	const [found] = ideas
		? SECTIONS.flatMap((section) =>
				[...ideas[section.kind], ...oursFor(learner.level, section.kind)]
					.filter((one) => one.title === title)
					.map((one) => ({ ...one, kind: section.kind, section: section.title }))
			)
		: [];
	const interests = learner.interests.split(/[\n,;]/).map((one) => one.trim());
	const theirs = interests.filter((one) => one && one.length <= IDEA_MAX).slice(0, IDEAS - 1);
	return {
		idea: found ?? null,
		/** A cover that is gone still says what they want to read about. */
		about: found || [...(title ?? '')].length > ABOUT_MAX ? '' : (title ?? ''),
		unit: unit && { id: unit.id, title: unit.title, goal: unit.goal },
		examples: [...theirs, ...ANYBODYS].slice(0, IDEAS),
		/** How long each length is written, in seconds. */
		takes
	};
};

export const actions: Actions = { start: startText };
