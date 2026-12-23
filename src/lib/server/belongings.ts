// What somebody has in the language they are learning, in plain words: for the pages that ask them
// whether it may go.
import { and, eq, exists, isNotNull, isNull, ne } from 'drizzle-orm';
import { unitsOf } from '../path.ts';
import { db } from './db.ts';
import type { Learner } from './learner.ts';
import { getPath } from './path.ts';
import { clips, courses, exercises, languages, lessons, messages, rounds, texts, words } from './schema.ts';

const some = (count: number, one: string, many = `${one}s`) =>
	count ? [`${count.toLocaleString('en')} ${count === 1 ? one : many}`] : [];

export async function listBelongings(learner: Pick<Learner, 'courseId' | 'level'>) {
	const { courseId, level } = learner;
	// Only what they have done something in, or what is there to be read or heard.
	const answered = db
		.select({ id: messages.id })
		.from(messages)
		.where(and(eq(messages.lessonId, lessons.id), eq(messages.author, 'learner')));
	const tried = db
		.select({ id: exercises.id })
		.from(exercises)
		.where(and(eq(exercises.roundId, rounds.id), isNotNull(exercises.answeredAt)));
	const [theirLessons, theirWords, theirTexts, theirClips, theirRounds, path] = await Promise.all([
		db.$count(lessons, and(eq(lessons.courseId, courseId), exists(answered))),
		db.$count(words, eq(words.courseId, courseId)),
		db.$count(texts, and(eq(texts.courseId, courseId), ne(texts.title, ''))),
		db.$count(clips, and(eq(clips.courseId, courseId), ne(clips.title, ''))),
		db.$count(rounds, and(eq(rounds.courseId, courseId), isNull(rounds.clipId), exists(tried))),
		getPath(learner)
	]);
	const states = [...path.states.values()];
	const shown = [...path.progress.values()].flat().length;
	const isAtStart =
		path.unit === unitsOf(level)[0] && !states.length && !shown && !path.begunIn.size;
	return {
		words: theirWords,
		things: [
			...some(theirLessons, 'lesson'),
			...some(theirWords, 'word and its reviews', 'words and their reviews'),
			...some(theirTexts, 'text'),
			...some(theirClips, 'recording'),
			...some(theirRounds, 'round of exercises', 'rounds of exercises')
		],
		/** Empty when they are at its first stop and have not shown anything yet. */
		path: isAtStart
			? []
			: [
					...(path.unit ? [`Your place: ${path.unit.title}`] : []),
					...some(states.filter((state) => state !== 'skipped').length, 'finished stop'),
					...some(states.filter((state) => state === 'skipped').length, 'skipped stop'),
					...some(shown, 'thing you have shown you can do', 'things you have shown you can do')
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
