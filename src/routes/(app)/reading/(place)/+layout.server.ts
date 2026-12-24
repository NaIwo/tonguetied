import { waitingFor } from '#lib/begun.ts';
import { SECTIONS } from '#lib/reading.ts';
import { fewOf, listBegun } from '#lib/server/begun.ts';
import { clockFor } from '#lib/server/day.ts';
import { currentJob, hasJustFailed } from '#lib/server/jobs.ts';
import { explainedIn } from '#lib/server/learner.ts';
import { knownSoFar, unitFor } from '#lib/server/path.ts';
import { shorten } from '#lib/server/reading/layout.ts';
import { ASKED, ensureIdeas, ideasJob, listIdeas, SHOWN } from '#lib/server/reading/ideas.ts';
import { areMarked, usualText } from '#lib/server/reading/usual.ts';
import { requireLearner } from '#lib/server/user.ts';
import { listSteps } from '#lib/server/ways.ts';
import type { LayoutServerLoad } from './$types';

/** What the true stories are about, by the language. */
const WHERE: Record<string, string> = {
	en: 'Britain, America and elsewhere',
	es: 'Spain and Latin America',
	de: 'Germany, Austria and Switzerland',
	fr: 'France and beyond',
	it: 'Italy',
	pl: 'Poland'
};

/** The place itself, which stays in sight under the question before a text, see `new`. */
export const load: LayoutServerLoad = async ({ locals, cookies, url, depends }) => {
	depends('app:begun');
	const learner = await requireLearner(locals);
	const { courseId, level, learning, interests } = learner;
	await ensureIdeas(learner);
	const [usual, unit, begun, ideas, known] = await Promise.all([
		usualText(cookies, courseId),
		unitFor(learner),
		listBegun(learner, clockFor(cookies), 'reading'),
		listIdeas(learner),
		knownSoFar(learner)
	]);
	const steps = unit && (await listSteps(courseId, [unit.id])).get(unit.id)!.steps;
	const topic = unit && steps && {
		...{ id: unit.id, title: unit.title, goal: unit.goal },
		...{ step: steps.findIndex(({ way }) => way === 'reading') + 1, of: steps.length },
		/** What there is about it already, so that nobody gets a second one. */
		href: waitingFor(begun, unit.id, 'reading')
	};
	/** What is new stands above everything else already. */
	const open = begun.find(({ state, isNew }) => state.is === 'begun' || (state.is === 'ready' && !isNew));
	/** With nothing to go on with, there is a story to begin with. */
	const first = open || topic ? null : (ideas.story.shift() ?? null);
	const where = WHERE[learning.code] ?? `where people speak ${learning.name}`;
	const about = {
		story: 'Something happens to somebody.',
		article: `True things about ${where}${interests.trim() ? ', and about what you like' : ''}.`,
		letter: 'What somebody wrote to somebody.'
	};
	return {
		level,
		grown: known?.grown ?? 1,
		explainedIn: explainedIn(learner).code,
		usual,
		areMarked: areMarked(cookies),
		/** The first of them, as there is little room. */
		likes: shorten(interests.split(/[\n,;]/).find((one) => one.trim())?.trim() ?? '', 16),
		open: open ?? null,
		topic,
		first,
		sections: SECTIONS.map(({ kind, title, other }) => {
			const key = ideasJob(courseId, kind);
			return {
				...{ kind, title, other, about: about[kind], covers: ideas[kind].slice(0, SHOWN) },
				job: currentJob(key),
				/** Whether somebody waits for it. What comes by itself must not change under their finger. */
				isAwaited: currentJob(key)?.kind === ASKED,
				hasFailed: hasJustFailed(key)
			};
		}),
		shelf: fewOf(begun.filter((one) => one !== open), url)
	};
};
