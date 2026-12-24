// What somebody has in the language they are learning, in plain words: for the pages that ask them
// whether it may go.
import { and, eq, exists, isNotNull, ne, or } from 'drizzle-orm';
import { UNITS, unitsOf } from '../path.ts';
import { db } from './db.ts';
import type { Learner } from './learner.ts';
import { listSeenGuides } from './learn/store.ts';
import { getPath } from './path.ts';
import { isPractice } from './practice/rounds.ts';
import { asides, clips, courses, exercises, languages, lessons, messages, rounds, texts, words } from './schema.ts';
import { listSteps } from './ways.ts';

const some = (count: number, one: string, many = `${one}s`) =>
	count ? [`${count.toLocaleString('en')} ${count === 1 ? one : many}`] : [];

export async function listBelongings(learner: Pick<Learner, 'courseId' | 'level'>) {
	const { courseId, level } = learner;
	// Only what they have done something in, or what is there to be read or heard.
	const answered = db
		.select({ id: messages.id })
		.from(messages)
		.where(and(eq(messages.lessonId, lessons.id), eq(messages.author, 'learner')));
	const asked = db.select({ id: asides.id }).from(asides).where(eq(asides.lessonId, lessons.id));
	const tried = db
		.select({ id: exercises.id })
		.from(exercises)
		.where(and(eq(exercises.roundId, rounds.id), isNotNull(exercises.answeredAt)));
	const [theirLessons, theirWords, theirTexts, theirClips, theirRounds, theirGuides, path, steps] = await Promise.all([
		db.$count(lessons, and(eq(lessons.courseId, courseId), or(exists(answered), exists(asked)))),
		db.$count(words, eq(words.courseId, courseId)),
		db.$count(texts, and(eq(texts.courseId, courseId), ne(texts.title, ''))),
		db.$count(clips, and(eq(clips.courseId, courseId), ne(clips.title, ''))),
		db.$count(rounds, and(eq(rounds.courseId, courseId), isPractice, exists(tried))),
		listSeenGuides(courseId),
		getPath(learner),
		listSteps(courseId, UNITS.map(({ id }) => id))
	]);
	const states = [...path.states.values()];
	// In a finished topic they go without saying.
	const open = [...steps].filter(([unit]) => !path.states.has(unit)).flatMap(([, { steps }]) => steps);
	const countIn = (places: Map<string, number[]>) => [...places.values()].flat().length;
	return {
		words: theirWords,
		things: [
			...some(theirLessons, 'lesson'),
			...some(theirGuides.length, 'guided lesson'),
			...some(theirWords, 'word and its reviews', 'words and their reviews'),
			...some(theirTexts, 'text'),
			...some(theirClips, 'recording'),
			...some(theirRounds, 'round of exercises', 'rounds of exercises')
		],
		/** Empty when they are at the first topic of their level and have not done anything there yet. */
		path: [
			...(path.unit && path.unit !== unitsOf(level)[0] ? [`Your place: ${path.unit.title}`] : []),
			...some(states.filter((state) => state !== 'skipped').length, 'finished topic'),
			...some(states.filter((state) => state === 'skipped').length, 'topic left out', 'topics left out'),
			...some(open.filter(({ isDone }) => isDone).length, 'finished step'),
			...some(countIn(path.progress), 'thing you have shown you can do', 'things you have shown you can do'),
			...some(countIn(path.begunIn), 'thing you have shown once', 'things you have shown once')
		]
	};
}

/** For the pages that delete all of it. */
export async function describeCourse(learner: Learner) {
	const { userId, courseId, learning } = learner;
	const others = await db
		.select({ name: languages.name })
		.from(courses)
		.innerJoin(languages, eq(languages.code, courses.language))
		.where(and(eq(courses.userId, userId), ne(courses.id, courseId)))
		.orderBy(languages.name);
	const { words, things } = await listBelongings(learner);
	return {
		...{ code: learning.code, name: learning.name, words, things },
		/** Languages they are learning too. */
		others: others.map(({ name }) => name)
	};
}
export type CourseToDelete = Awaited<ReturnType<typeof describeCourse>>;
