import { explainedIn, listHardWords, listSkills } from '#lib/server/learner.ts';
import { clockFor } from '#lib/server/day.ts';
import { canJudge } from '#lib/server/ear/judge.ts';
import { getPath } from '#lib/server/path.ts';
import { YOUR_MISTAKES } from '#lib/server/practice/rounds.ts';
import {
	countCanDos,
	countWords,
	daysToShow,
	listDays,
	listMistakesToShow,
	startOf
} from '#lib/server/progress.ts';
import { requireLearner } from '#lib/server/user.ts';
import { getLimits, getQueue } from '#lib/server/words/reviews.ts';
import type { PageServerLoad } from './$types';

const MISTAKES = 5;
const WEAK_SPOTS = 6;
const HARD_WORDS = 8;

export const load: PageServerLoad = async ({ locals, cookies }) => {
	const learner = await requireLearner(locals);
	const { courseId, userId, level, learning } = learner;
	const clock = clockFor(cookies);
	const days = daysToShow(await startOf(courseId), clock);
	const [doings, path, words, queue, mistakes, skills, hard] = await Promise.all([
		listDays(courseId, clock, days),
		getPath(learner),
		countWords(courseId),
		getLimits(userId).then((limits) => getQueue(courseId, limits, clock)),
		listMistakesToShow(courseId, MISTAKES),
		listSkills(courseId),
		canJudge(userId, learning.code).then((listens) => (listens ? listHardWords(courseId) : []))
	]);
	const { left } = queue;
	return {
		learning: learning.code,
		explainedIn: explainedIn(learner).code,
		/** The first moment of each day on the page, today last. */
		days: Array.from({ length: days }, (_, index) => clock.startOfDay(index + 1 - days)),
		doings,
		canDos: countCanDos(path, level),
		words,
		toReview: left.new + left.learning + left.review,
		mistakes,
		yourMistakes: YOUR_MISTAKES,
		weakSpots: skills.filter(({ mastery }) => mastery === 'weak').map(({ name }) => name).slice(0, WEAK_SPOTS),
		hardToSay: hard.map(({ word }) => word).slice(0, HARD_WORDS)
	};
};
