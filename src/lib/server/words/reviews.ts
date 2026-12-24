// Asking the flashcards: which one is next, what an answer does, and taking it back.
import { and, asc, desc, eq, gt, gte, lt, ne, or, sql } from 'drizzle-orm';
import { db } from '../db.ts';
import type { Clock } from '../day.ts';
import { cards, reviews, users, words, type CardBefore } from '../schema.ts';
import { DIRECTIONS, type Direction, type Rating } from '../../words.ts';
import { answers, luckOf } from './schedule.ts';
import { isId, type Card, type Word } from './store.ts';

/** Like Anki, a card that is being learned comes back early when nothing else is left. */
const LEARN_AHEAD = 20 * 60_000;
const LONGEST_ANSWER = 60_000;
/** So many cards are enough for once. */
export const SET = 20;
/** With no more than this left there is no point in stopping. */
const NO_STOP = 5;

/** How many of those that are due come before the end. */
export const wordsAtOnce = (due: number) => (due > SET + NO_STOP ? SET : due);

export type Limits = Pick<
	typeof users.$inferSelect,
	'newPerDay' | 'reviewsPerDay' | 'retention' | 'cardDesign' | 'cardDirection'
>;

export async function getLimits(userId: string): Promise<Limits> {
	const [limits] = await db
		.select({
			newPerDay: users.newPerDay,
			reviewsPerDay: users.reviewsPerDay,
			retention: users.retention,
			cardDesign: users.cardDesign,
			cardDirection: users.cardDirection
		})
		.from(users)
		.where(eq(users.id, userId));
	if (!limits) throw new Error('This user does not exist');
	return limits;
}

/** What new words are asked for. */
export async function directionsOf(userId: string): Promise<readonly Direction[]> {
	const { cardDirection } = await getLimits(userId);
	return cardDirection ? [cardDirection] : DIRECTIONS;
}

export type Queue = {
	card: Card | null;
	word: Word | null;
	/** What is left today, as Anki counts it. */
	left: { new: number; learning: number; review: number };
	/** New cards over the limit of the day. */
	moreNew: number;
	/** How many of the new ones have no meaning yet, so that they cannot be asked. */
	unwritten: number;
	/** When the next card of today comes, if none is ready. */
	nextAt: Date | null;
	/** How many cards they have answered today. */
	done: number;
	/** Enough for once, while there is more for today. */
	isEnough: boolean;
	/** Where the card is among those of this sitting, as "3 of 20". */
	place: string;
};

/** The words that nobody has asked them yet. */
export const listFresh = async (courseId: string) =>
	(
		await db
			.selectDistinct({ term: words.term })
			.from(words)
			.innerJoin(cards, eq(cards.wordId, words.id))
			.where(and(eq(words.courseId, courseId), eq(words.known, false), eq(cards.suspended, false), eq(cards.state, 'new')))
	).map(({ term }) => term);

/**
 * What to ask now. `extra` raises today's limit of new cards. `first` is a card to ask before the
 * others, after its answer has been taken back. Once `until` cards have been answered today, only those
 * that are being learned still come, so that none is left half learned.
 */
export async function getQueue(
	courseId: string,
	limits: Limits,
	{ now, startOfDay }: Clock,
	{ extra = 0, first = '', until = Infinity } = {}
): Promise<Queue> {
	const today = startOfDay();
	const tomorrow = startOfDay(1);
	const open = and(
		eq(words.courseId, courseId),
		eq(words.known, false),
		or(ne(words.meaning, ''), words.draft),
		eq(cards.suspended, false)
	);
	const isWritten = sql<boolean>`${words.meaning} <> ''`;

	const [answeredToday, waiting, fresh] = await Promise.all([
		db
			.select({ wordId: cards.wordId, cardId: cards.id, state: reviews.state })
			.from(reviews)
			.innerJoin(cards, eq(cards.id, reviews.cardId))
			.innerJoin(words, eq(words.id, cards.wordId))
			.where(and(eq(words.courseId, courseId), gte(reviews.at, today))),
		db
			.select({
				...{ id: cards.id, wordId: cards.wordId, state: cards.state, due: cards.due },
				isWritten
			})
			.from(cards)
			.innerJoin(words, eq(words.id, cards.wordId))
			.where(and(open, ne(cards.state, 'new'), lt(cards.due, tomorrow)))
			// The order within a day is by chance, but stays the same.
			.orderBy(asc(cards.due), sql`md5(${cards.id}::text || ${today.toISOString()})`),
		db
			.select({ id: cards.id, wordId: cards.wordId, isWritten })
			.from(cards)
			.innerJoin(words, eq(words.id, cards.wordId))
			.where(and(open, eq(cards.state, 'new')))
			.orderBy(asc(words.id), asc(cards.direction))
	]);

	// The other card of a word would give the answer away, so it waits until tomorrow.
	const askedToday = new Map(answeredToday.map(({ wordId, cardId }) => [wordId, cardId]));
	const siblings = new Set<string>();
	const isFree = ({ id, wordId }: { id: string; wordId: string }) => {
		if (siblings.has(wordId) || (askedToday.get(wordId) ?? id) !== id) return false;
		siblings.add(wordId);
		return true;
	};

	const learning = waiting.filter(({ state }) => state !== 'review');
	for (const { wordId } of learning) siblings.add(wordId);
	const doneOf = (state: Card['state']) =>
		new Set(answeredToday.filter((answer) => answer.state === state).map(({ cardId }) => cardId)).size;
	// As in Anki, new cards count as reviews too, so there are none after a break full of reviews.
	const reviewsLeft = Math.max(
		0,
		limits.reviewsPerDay + extra - doneOf('review') - doneOf('new')
	);
	const due = waiting
		.filter(({ state }) => state === 'review')
		.filter(isFree)
		.slice(0, reviewsLeft);
	const newCards = fresh.filter(isFree);
	const newLeft = Math.min(limits.newPerDay + extra - doneOf('new'), reviewsLeft - due.length);
	const allowed = newCards.slice(0, Math.max(0, newLeft));

	const written = allowed.filter((card) => card.isWritten);
	const done = new Set(answeredToday.map(({ cardId }) => cardId)).size;
	const isEnough = done >= until && due.length + allowed.length > NO_STOP;
	const isAnswered = ({ id }: { id: string }) => answeredToday.some(({ cardId }) => cardId === id);
	const rest = due.length + allowed.length + learning.filter((card) => !isAnswered(card)).length;

	const ready = learning.filter((card) => card.due <= now);
	const soon = learning.filter((card) => card.due.getTime() <= now.getTime() + LEARN_AHEAD);
	// New cards are spread evenly among the reviews.
	const newIsNext =
		written.length > 0 &&
		(!due.length || doneOf('new') * due.length <= doneOf('review') * allowed.length);
	const next =
		[...learning, ...due, ...written].find(({ id }) => id === first) ??
		ready[0] ??
		(isEnough ? null : newIsNext ? written[0] : due[0]) ??
		soon[0];

	const [row] = next
		? await db
				.select({ card: cards, word: words })
				.from(cards)
				.innerJoin(words, eq(words.id, cards.wordId))
				.where(eq(cards.id, next.id))
		: [];
	return {
		card: row?.card ?? null,
		word: row?.word ?? null,
		left: { new: allowed.length, learning: learning.length, review: due.length },
		moreNew: newCards.length - allowed.length,
		unwritten: allowed.length - written.length,
		nextAt: row ? null : (learning[0]?.due ?? null),
		done,
		isEnough: isEnough && !row,
		place: !next ? '' : isAnswered(next) ? 'Again' : placeAt(done, rest, until)
	};
}

/** Counts cards, not answers, so what comes back in between does not move it. */
export function placeAt(done: number, rest: number, until: number) {
	const before = Number.isFinite(until) ? until - SET : 0;
	const place = done - before + 1;
	const total = done + rest > until + NO_STOP ? SET : done + rest - before;
	return `${place} of ${Math.max(place, total)}`;
}

const findCard = async (tx: Pick<typeof db, 'select'>, courseId: string, id: string) => {
	if (!isId(id)) return null;
	const [row] = await tx
		.select({ card: cards })
		.from(cards)
		.innerJoin(words, eq(words.id, cards.wordId))
		.where(and(eq(cards.id, id), eq(words.courseId, courseId)))
		.for('update', { of: cards });
	return row?.card ?? null;
};

export type Answer = {
	card: string;
	/** How many answers the card had when it was shown, so that a double click counts once. */
	reps: number;
	rating: Rating;
	took: number;
};

/** Returns false if the card has been answered in the meantime, as on another device. */
export const answerCard = (courseId: string, answer: Answer, retention: number, clock: Clock) =>
	db.transaction(async (tx) => {
		const card = await findCard(tx, courseId, answer.card);
		if (!card || card.reps !== answer.reps) return false;
		const next = answers(card, clock, retention / 100, luckOf(card.id, card.reps))[answer.rating];
		const { state, interval, stability, difficulty, step, reps, lapses } = card;
		const before: CardBefore = {
			...{ state, interval, stability, difficulty, step, reps, lapses },
			due: card.due.toISOString(),
			lastReview: card.lastReview?.toISOString() ?? null
		};
		await tx.update(cards).set(next).where(eq(cards.id, card.id));
		await tx.insert(reviews).values({
			cardId: card.id,
			at: clock.now,
			rating: answer.rating,
			state,
			interval: next.interval,
			took: Math.max(0, Math.min(LONGEST_ANSWER, Math.round(answer.took) || 0)),
			before
		});
		return true;
	});

/** The latest answer of today, if it can be taken back. */
export async function lastAnswer(courseId: string, clock: Clock) {
	const [last] = await db
		.select({ id: reviews.id, cardId: reviews.cardId, before: reviews.before, reps: cards.reps })
		.from(reviews)
		.innerJoin(cards, eq(cards.id, reviews.cardId))
		.innerJoin(words, eq(words.id, cards.wordId))
		.where(and(eq(words.courseId, courseId), gte(reviews.at, clock.startOfDay())))
		.orderBy(desc(reviews.at))
		.limit(1);
	// Started over or replaced since then.
	return last?.before && last.reps === last.before.reps + 1 ? { ...last, before: last.before } : null;
}

/** Returns the card to ask again. */
export async function undo(courseId: string, clock: Clock) {
	const last = await lastAnswer(courseId, clock);
	if (!last) return null;
	const { due, lastReview, ...before } = last.before;
	return db.transaction(async (tx) => {
		// Answered again in another tab, just now.
		const card = await findCard(tx, courseId, last.cardId);
		if (card?.reps !== before.reps + 1) return null;
		const removed = await tx.delete(reviews).where(eq(reviews.id, last.id)).returning();
		if (!removed.length) return null;
		await tx
			.update(cards)
			.set({ ...before, due: new Date(due), lastReview: lastReview ? new Date(lastReview) : null })
			.where(eq(cards.id, last.cardId));
		return last.cardId;
	});
}

/** When they have last gone over a word. */
export async function lastReviewAt(courseId: string) {
	const [last] = await db
		.select({ at: reviews.at })
		.from(reviews)
		.innerJoin(cards, eq(cards.id, reviews.cardId))
		.innerJoin(words, eq(words.id, cards.wordId))
		.where(eq(words.courseId, courseId))
		.orderBy(desc(reviews.at))
		.limit(1);
	return last?.at ?? null;
}

/** Until they have gone over so many, nobody knows better. In seconds. */
const ENOUGH = 20;
const GUESS = 12;
const LATEST = 200;
/** How long one word takes them on a day, with all the times it comes back. */
export async function secondsPerWord(courseId: string) {
	const latest = await db
		.select({ card: reviews.cardId, at: reviews.at, took: reviews.took })
		.from(reviews)
		.innerJoin(cards, eq(cards.id, reviews.cardId))
		.innerJoin(words, eq(words.id, cards.wordId))
		// Without JavaScript nobody measures it.
		.where(and(eq(words.courseId, courseId), gt(reviews.took, 0)))
		.orderBy(desc(reviews.at))
		.limit(LATEST);
	const asked = new Set(latest.map(({ card, at }) => `${card} ${at.toDateString()}`)).size;
	return asked < ENOUGH ? GUESS : latest.reduce((sum, { took }) => sum + took, 0) / 1000 / asked;
}

export async function hasCards(courseId: string) {
	const some = await db
		.select({ id: cards.id })
		.from(cards)
		.innerJoin(words, eq(words.id, cards.wordId))
		.where(eq(words.courseId, courseId))
		.limit(1);
	return some.length > 0;
}

/** Reviews on each of the coming days, for the page that says there is nothing left today. */
export async function comingDays(courseId: string, { startOfDay }: Clock, days = 7) {
	const rows = await db
		.select({ due: cards.due })
		.from(cards)
		.innerJoin(words, eq(words.id, cards.wordId))
		.where(
			and(
				eq(words.courseId, courseId),
				eq(words.known, false),
				eq(cards.suspended, false),
				ne(cards.state, 'new'),
				lt(cards.due, startOfDay(days + 1))
			)
		);
	return Array.from({ length: days }, (_, index) => {
		const [from, to] = [startOfDay(index + 1), startOfDay(index + 2)];
		return rows.filter(({ due }) => (due >= from || index === 0) && due < to).length;
	});
}

/** The words the learner is working on, for the teacher: first the ones that do not stick. */
export type PracticeWord = Pick<
	Word,
	'term' | 'article' | 'kind' | 'meaning' | 'example' | 'exampleMeaning'
> & {
	isInProgress: boolean;
	/** Saved, and never reviewed yet. */
	isNew: boolean;
};

const FOR_PRACTICE = 400;
/** The words of a course, and whether each is due or being learned. For exercises made of them. */
export async function wordsForPractice(courseId: string): Promise<PracticeWord[]> {
	const isOpen = sql`${cards.state} <> 'new' and not ${cards.suspended}`;
	return db
		.select({
			...{ term: words.term, article: words.article, kind: words.kind, meaning: words.meaning },
			...{ example: words.example, exampleMeaning: words.exampleMeaning },
			isInProgress: sql<boolean>`bool_or(${isOpen} and (${cards.interval} < 21 or ${cards.due} <= now()))`,
			isNew: sql<boolean>`bool_and(${cards.state} = 'new' and not ${cards.suspended})`
		})
		.from(words)
		.innerJoin(cards, eq(cards.wordId, words.id))
		.where(and(eq(words.courseId, courseId), eq(words.known, false), eq(words.draft, false)))
		.groupBy(words.id)
		.orderBy(desc(words.id))
		.limit(FOR_PRACTICE);
}

export async function wordsInProgress(courseId: string, limit = 30) {
	return db
		.select({ term: words.term, meaning: words.meaning, lapses: sql<number>`max(${cards.lapses})`.mapWith(Number) })
		.from(words)
		.innerJoin(cards, eq(cards.wordId, words.id))
		.where(
			and(
				eq(words.courseId, courseId),
				eq(words.known, false),
				eq(cards.suspended, false),
				ne(cards.state, 'new'),
				lt(cards.interval, 21)
			)
		)
		.groupBy(words.id)
		.orderBy(desc(sql`max(${cards.lapses})`), desc(sql`max(${cards.lastReview})`))
		.limit(limit);
}
