import { explainedIn, listHardWords, listOpenMistakes, listSkills } from '#lib/server/learner.ts';
import { clockFor } from '#lib/server/day.ts';
import { canJudge } from '#lib/server/ear/judge.ts';
import { getPath } from '#lib/server/path.ts';
import { YOUR_MISTAKES } from '#lib/server/practice/rounds.ts';
import {
	barsFor,
	countCanDos,
	countWords,
	listDays,
	listKnown,
	startOf
} from '#lib/server/progress.ts';
import { requireLearner } from '#lib/server/user.ts';
import { getLimits, getQueue } from '#lib/server/words/reviews.ts';
import type { PageServerLoad } from './$types';

const MISTAKES = 5;
const WEAK_SPOTS = 6;
const HARD_WORDS = 8;

export const load: PageServerLoad = async ({ locals, cookies, url }) => {
	const learner = await requireLearner(locals);
	const { courseId, userId, level, learning } = learner;
	const clock = clockFor(cookies);
	const isAll = url.searchParams.get('since') === 'start';
	const { starts, step, hasMore } = barsFor(await startOf(courseId), clock, isAll);
	const [doings, path, words, queue, mistakes, skills, hard] = await Promise.all([
		listDays(courseId, starts),
		getPath(learner),
		countWords(courseId).then(async (words) => ({
			...words,
			/** At the beginning of each bar, and now. */
			over: words.all ? await listKnown(courseId, starts, words.levels.known) : []
		})),
		getLimits(userId).then((limits) => getQueue(courseId, limits, clock)),
		listOpenMistakes(courseId, undefined, true),
		listSkills(courseId),
		canJudge(userId, learning.code).then((listens) => (listens ? listHardWords(courseId) : []))
	]);
	const { left } = queue;
	return {
		learning: learning.code,
		explainedIn: explainedIn(learner).code,
		/** The first day of each bar in the chart, in UTC, and how many days there are in one. */
		starts: starts.map(clock.dateOf),
		step,
		/** Whether there is more than the last weeks, and whether that is here. */
		hasMore,
		isAll: isAll && hasMore,
		doings,
		canDos: countCanDos(path, level),
		words,
		toReview: left.new + left.learning + left.review,
		mistakes: mistakes
			.slice(0, MISTAKES)
			.map(({ ids, wrong, right, why }) => ({ wrong, right, why, times: ids.length })),
		yourMistakes: YOUR_MISTAKES,
		weakSpots: skills.filter(({ mastery }) => mastery === 'weak').map(({ name }) => name).slice(0, WEAK_SPOTS),
		hardToSay: hard.map(({ word }) => word).slice(0, HARD_WORDS)
	};
};
