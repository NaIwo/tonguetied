import { redirect } from '@sveltejs/kit';
import { isTyped } from '#lib/exercises/check.ts';
import { ROUND_LENGTHS } from '#lib/exercises/types.ts';
import { listOpenMistakes, listSkills } from '#lib/server/learner.ts';
import { startPractice } from '#lib/server/practice/start.ts';
import { PER_MISTAKE } from '#lib/server/practice/writer.ts';
import { requireLearner } from '#lib/server/user.ts';
import { timeFor } from '#lib/server/works.ts';
import type { Actions, PageServerLoad } from './$types';

const MISTAKES_SHOWN = 3;
const IDEAS = 3;
const IDEA_MAX = 30;
/** For those of whom nothing is known yet. */
const ANYBODYS = ['The past', 'Prepositions', 'Food'];

export const load: PageServerLoad = async ({ locals, url, parent }) => {
	const learner = await requireLearner(locals);
	const { kinds, words, mistakes: mine } = await parent();
	const about = url.searchParams.get('about');
	const kind = kinds.find((one) => one.kind === url.searchParams.get('kind'));
	const isThere = about === 'topic' || (about === 'mistakes' && mine.all) || (about === 'words' && words);
	if (!kind && !isThere) redirect(303, '/practice');
	const [mistakes, skills, takes] = await Promise.all([
		about === 'mistakes' ? listOpenMistakes(learner.courseId) : [],
		about === 'topic' ? listSkills(learner.courseId) : [],
		Promise.all(ROUND_LENGTHS.map((length) => timeFor('round', length)))
	]);
	const weak = skills.flatMap(({ name, mastery }) =>
		mastery !== 'known' && name.length <= IDEA_MAX ? name : []
	);
	return {
		of: kind ? null : (about as 'mistakes' | 'words' | 'topic'),
		kind: kind ?? null,
		wrong: mistakes.slice(0, MISTAKES_SHOWN).map(({ wrong, right }) => ({ wrong, right })),
		/** So many exercises can be about their mistakes. */
		most: PER_MISTAKE * mistakes.length,
		ideas: [...new Set([...weak, ...ANYBODYS])].slice(0, IDEAS),
		/** Whether they can tap or type. */
		canType: !kind || isTyped(kind, 'type'),
		/** How long they are made, in seconds. What is made without Claude is there at once. */
		takes: kind?.kind === 'aloud' || about === 'words' ? null : takes,
		learning: learner.learning.code
	};
};

export const actions: Actions = { start: startPractice };
