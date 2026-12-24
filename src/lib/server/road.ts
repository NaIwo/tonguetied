// The path as a road: the stops of a chapter, what they hold, what somebody has shown there and did.
import { and, eq, inArray, isNotNull, isNull, max, ne, or, sql } from 'drizzle-orm';
import type { IconName } from '../icons.ts';
import { LEVELS } from '../levels.ts';
import { toLearner, unitsOf, type Unit } from '../path.ts';
import type { StopState } from '../road.ts';
import { db } from './db.ts';
import type { Learner } from './learner.ts';
import { stateOf, type Path } from './path.ts';
import { titleOf as titleOfRound } from './practice/rounds.ts';
import { clips, exercises, lessons, messages, rounds, texts } from './schema.ts';
import { titleOf as titleOfLesson } from './teacher/lessons.ts';

/** Something they did in a unit. */
export type Trace = {
	href: string;
	icon: IconName;
	title: string;
	/** Whether the title is in the language they learn. */
	isLearned: boolean;
	/** How it went, or where they have stopped. */
	detail: string;
	at: Date;
};

/** Where somebody has stopped. Nothing if they have not begun, or if only what comes back is left. */
export const placeIn = (done: number, total: number) =>
	done && done < total ? `${done} of ${total}` : '';

/** How much of a unit is listed. The rest is in the places of the app. */
const TRACES_SHOWN = 12;

/** What they did in these units, by unit, the latest first. Nothing that was only begun by a tap. */
export async function listTraces(courseId: string, units: string[]) {
	const byLearner = and(eq(messages.lessonId, lessons.id), eq(messages.author, 'learner'));
	const isOwn = sql`${exercises.content} ->> 'again' is null`;
	const counts = {
		total: sql`count(*) filter (where ${isOwn})`.mapWith(Number),
		right: sql`count(*) filter (where ${isOwn} and ${exercises.result} in ('right', 'close'))`.mapWith(Number),
		answered: sql`count(*) filter (where ${isOwn} and ${exercises.result} is not null)`.mapWith(Number),
		at: max(exercises.answeredAt)
	};
	const [theirLessons, theirRounds, theirClips, theirTexts] = await Promise.all([
		db
			.select({ id: lessons.id, title: lessons.title, unit: lessons.unit, at: max(messages.createdAt) })
			.from(lessons)
			.innerJoin(messages, byLearner)
			.where(and(eq(lessons.courseId, courseId), inArray(lessons.unit, units)))
			.groupBy(lessons.id),
		db
			.select({
				...{ id: rounds.id, about: rounds.about, kind: rounds.kind, unit: rounds.unit },
				...{ finishedAt: rounds.finishedAt, ...counts }
			})
			.from(rounds)
			.innerJoin(exercises, eq(exercises.roundId, rounds.id))
			.where(and(eq(rounds.courseId, courseId), isNull(rounds.clipId), inArray(rounds.unit, units)))
			.groupBy(rounds.id)
			.having(({ answered }) => sql`${answered} > 0`),
		db
			.select({ id: clips.id, title: clips.title, unit: clips.unit, createdAt: clips.createdAt, ...counts })
			.from(clips)
			.leftJoin(rounds, eq(rounds.clipId, clips.id))
			.leftJoin(exercises, eq(exercises.roundId, rounds.id))
			.where(and(eq(clips.courseId, courseId), ne(clips.title, ''), inArray(clips.unit, units)))
			.groupBy(clips.id)
			.having(({ answered }) => sql`${answered} > 0`),
		db
			.select({
				...{ id: texts.id, title: texts.title, unit: texts.unit, createdAt: texts.createdAt },
				...{ readAt: texts.readAt, finishedAt: texts.finishedAt }
			})
			.from(texts)
			.where(
				and(
					eq(texts.courseId, courseId),
					ne(texts.title, ''),
					inArray(texts.unit, units),
					or(isNotNull(texts.readAt), isNotNull(texts.finishedAt))
				)
			)
	]);
	const result = ({ answered, right, total }: { answered: number; right: number; total: number }) =>
		answered && answered === total ? `${right} of ${total} right` : placeIn(answered, total);
	const all: (Trace & { unit: string | null })[] = [
		...theirLessons.map(({ id, title, unit, at }) => ({
			...{ unit, href: `/lessons/${id}`, icon: 'lessons' as const, isLearned: false },
			...{ title: titleOfLesson({ title, unit }), detail: '', at: at ?? new Date(0) }
		})),
		...theirRounds.map(({ id, about, kind, unit, at, ...round }) => ({
			...{ unit, href: `/practice/${id}`, icon: 'practice' as const, isLearned: false },
			// They know which unit it is of.
			...{ title: titleOfRound({ about, kind, unit: null }), detail: result(round), at: at ?? new Date(0) }
		})),
		...theirClips.map(({ id, title, unit, at, createdAt, ...round }) => ({
			...{ unit, href: `/listening/${id}`, icon: 'listening' as const, isLearned: true },
			...{ title, detail: result(round), at: at ?? createdAt }
		})),
		...theirTexts.map(({ id, title, unit, readAt, finishedAt, createdAt }) => ({
			...{ unit, href: `/reading/${id}`, icon: 'reading' as const, isLearned: true, title },
			...{ detail: finishedAt ? '' : 'Not finished', at: finishedAt ?? readAt ?? createdAt }
		}))
	];
	const byUnit = new Map<string, Trace[]>();
	for (const { unit, ...trace } of all.sort((a, b) => b.at.getTime() - a.at.getTime())) {
		const same = byUnit.get(unit ?? '') ?? [];
		if (same.length < TRACES_SHOWN) byUnit.set(unit ?? '', [...same, trace]);
	}
	return byUnit;
}

type Follower = Pick<Learner, 'followPath'>;

export const stateIn = ({ unit, states }: Path, { followPath }: Follower, id: string): StopState =>
	followPath && unit?.id === id ? 'now' : (states.get(id) ?? null);

/** The stops for these units, with what somebody can do in each of them. */
export const stopsOf = (path: Path, learner: Follower, units: Unit[]) =>
	units.map(({ id, title, goal, can, reviews }) => ({
		id,
		title,
		goal,
		isReview: Boolean(reviews),
		state: stateIn(path, learner, id),
		can: can.map((text, index) => ({
			text: toLearner(text),
			state: stateOf(index, path.progress.get(id), path.begunIn.get(id))
		}))
	}));

/** What a unit brings, piece by piece, for the page. A review brings nothing but what was before it. */
export function contentOf({ words, grammar, sounds, reviews }: Unit, language: string) {
	const pieces = (text = '') => text.split('; ').filter(Boolean);
	return {
		reviews: reviews?.map(({ title }) => title) ?? [],
		words: pieces(words),
		grammar: pieces(grammar?.[language]),
		sounds: pieces(sounds?.[language])
	};
}

/** How far they are in each level. What was left out is not something they have done. */
export const levelsOf = ({ states }: Path) =>
	LEVELS.map((level) => {
		const theirs = unitsOf(level).map(({ id }) => states.get(id));
		const skipped = theirs.filter((state) => state === 'skipped').length;
		return { level, of: theirs.length, over: theirs.filter(Boolean).length - skipped, skipped };
	});
