// Rounds of exercises, whoever writes them: practice/writer.ts, or listening about a clip. An answer
// is checked and saved here, and what it says about the learner goes where the other ways of learning
// see it: to the path and to the mistakes.
import { and, asc, desc, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import { hideAnswer, hintFor, type Asked } from '../../exercises/ask.ts';
import {
	accept,
	check,
	isTyped,
	mistakeIn,
	type Checked,
	type Rules
} from '../../exercises/check.ts';
import {
	LISTENING_KINDS,
	PRACTICE_KINDS,
	type AnswerMode,
	type Exercise,
	type ExerciseKind,
	type Result
} from '../../exercises/types.ts';
import { findUnit } from '../../path.ts';
import { db } from '../db.ts';
import { currentJob } from '../jobs.ts';
import { recordEvidence, type Evidence } from '../path.ts';
import { courses, exercises, mistakes, rounds, users } from '../schema.ts';
import { isId } from '../words/store.ts';

export type Round = typeof rounds.$inferSelect;
type Row = typeof exercises.$inferSelect;
type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Whatever writes the exercises of a round runs under this name. The round goes on until it is over. */
export const roundJob = (roundId: string) => `round:${roundId}`;

export type NewRound = {
	mode: AnswerMode;
	unit?: string | null;
	about?: string;
	kind?: ExerciseKind | null;
	clipId?: string;
};

export async function createRound(courseId: string, round: NewRound) {
	const [created] = await db.insert(rounds).values({ courseId, ...round }).returning({ id: rounds.id });
	if (!created) throw new Error('The round was not saved');
	return created.id;
}

const lock = (tx: Transaction, roundId: string) =>
	tx.select({ id: rounds.id }).from(rounds).where(eq(rounds.id, roundId)).for('update');

async function append(tx: Transaction, roundId: string, contents: Exercise[]) {
	if (!contents.length) return;
	const [last] = await tx
		.select({ number: exercises.number })
		.from(exercises)
		.where(eq(exercises.roundId, roundId))
		.orderBy(desc(exercises.number))
		.limit(1);
	const next = (last?.number ?? 0) + 1;
	await tx
		.insert(exercises)
		.values(contents.map((content, index) => ({ roundId, number: next + index, content })));
}

/** Puts them at the end of the round. Can be called while the learner is answering the others. */
export const addExercises = (roundId: string, contents: Exercise[]) =>
	db.transaction(async (tx) => {
		const [round] = await lock(tx, roundId);
		// It may have been deleted in the meantime.
		if (!round) return;
		await append(tx, roundId, contents);
		// What was there may be answered already, if the rest had to be written again.
		await tx.update(rounds).set({ finishedAt: null }).where(eq(rounds.id, roundId));
	});

/** What the round has so far, without what comes back. */
export const exercisesOf = async (roundId: string) =>
	(await listRows(roundId)).map(({ content }) => content).filter(({ again }) => !again);

export async function findRound(courseId: string, id: string): Promise<Round | null> {
	if (!isId(id)) return null;
	const [round] = await db
		.select()
		.from(rounds)
		.where(and(eq(rounds.id, id), eq(rounds.courseId, courseId)));
	return round ?? null;
}

const listRows = (roundId: string) =>
	db.select().from(exercises).where(eq(exercises.roundId, roundId)).orderBy(asc(exercises.number));

async function rulesFor(courseId: string): Promise<Rules> {
	const [rules] = await db
		.select({ language: courses.language, strictAccents: users.strictAccents })
		.from(courses)
		.innerJoin(users, eq(users.id, courses.userId))
		.where(eq(courses.id, courseId));
	if (!rules) throw new Error('This course does not exist');
	return rules;
}

/** An exercise as a page gets it. */
export type Shown = { number: number; helped: boolean } & (
	| {
			result: null;
			asked: Asked;
			/** Once they have asked for it. */
			hint: string | null;
			canHelp: boolean;
	  }
	| {
			result: Result;
			answer: string;
			exercise: Exercise;
			checked: Checked;
			/** Whether they can say that theirs is right too. */
			canDispute: boolean;
	  }
);

function show({ number, content, answer, result, helped }: Row, mode: AnswerMode, rules: Rules): Shown {
	if (!result || answer === null) {
		const hint = hintFor(content, mode);
		const asked = hideAnswer(content, mode);
		return { number, helped, result: null, asked, hint: helped ? hint : null, canHelp: hint !== null };
	}
	// The rules may have changed since, but not what it was then.
	const checked = { ...check(content, answer, rules), result };
	const canDispute = result === 'wrong' && !content.verdict && accept(content, answer) !== null;
	return { number, helped, result, answer, exercise: content, checked, canDispute };
}

/** The exercises of a round, with the right answers of those that are answered. */
export async function readRound({ id, courseId, mode }: Round) {
	const [rows, rules] = await Promise.all([listRows(id), rulesFor(courseId)]);
	return rows.map((row) => show(row, mode, rules));
}

export async function giveHint({ id }: Round, number: number) {
	await db
		.update(exercises)
		.set({ helped: true })
		.where(and(eq(exercises.roundId, id), eq(exercises.number, number), isNull(exercises.result)));
}

const HEARD = new Set<ExerciseKind>(LISTENING_KINDS.map(({ kind }) => kind));

function evidenceOf(round: Round, { content, helped }: Pick<Row, 'content' | 'helped'>, right: boolean) {
	const { target, again } = content;
	const unit = target.unit ?? round.unit;
	if (!unit || target.can === undefined) return [];
	const how: Evidence['how'] =
		round.clipId || HEARD.has(content.kind)
			? 'understood'
			: isTyped(content, round.mode)
				? 'produced'
				: 'picked';
	// They have just seen the answer to one that comes back.
	return [{ unit, can: target.can, how, right, helped: helped || Boolean(again) }];
}

/** Right on two days when they wrote it themselves, or on four when they picked it. */
const ENOUGH_DAYS = 2;
const PICKED_DAY = 0.5;

/** Closes the mistakes an exercise came back to, once they have got them right often enough. */
async function closeMistakes(courseId: string, ids: string[]) {
	for (const id of ids) {
		const rows = await db
			.select({ exercise: exercises, mode: rounds.mode })
			.from(exercises)
			.innerJoin(rounds, eq(rounds.id, exercises.roundId))
			.where(
				and(
					eq(rounds.courseId, courseId),
					isNotNull(exercises.answeredAt),
					sql`${exercises.content} @> ${JSON.stringify({ target: { mistakes: [id] } })}::jsonb`
				)
			)
			.orderBy(desc(exercises.answeredAt));
		const days = new Map<string, number>();
		for (const { exercise, mode } of rows) {
			const { result, content, helped, answeredAt } = exercise;
			if (result === 'wrong') break;
			if (helped || content.again || !answeredAt) continue;
			const day = answeredAt.toISOString().slice(0, 10);
			const worth = isTyped(content, mode) ? 1 : PICKED_DAY;
			days.set(day, Math.max(days.get(day) ?? 0, worth));
		}
		if ([...days.values()].reduce((sum, worth) => sum + worth, 0) >= ENOUGH_DAYS)
			await db
				.update(mistakes)
				.set({ fixedAt: new Date() })
				.where(and(eq(mistakes.id, id), eq(mistakes.courseId, courseId), isNull(mistakes.fixedAt)));
	}
}

/** Over once everything is answered and nothing more is being written. */
export async function finishRound(roundId: string) {
	const open = db
		.select({ id: exercises.id })
		.from(exercises)
		.where(and(eq(exercises.roundId, roundId), isNull(exercises.result)));
	await db
		.update(rounds)
		.set({ finishedAt: new Date() })
		.where(and(eq(rounds.id, roundId), isNull(rounds.finishedAt), sql`not exists ${open}`));
}

/**
 * Checks and saves an answer. Null if there is no such exercise or it is answered already, as on
 * another device. In practice, what went wrong comes back at the end of the round.
 */
export async function answerExercise(round: Round, number: number, answer: string, helped = false) {
	const { id, courseId } = round;
	const rules = await rulesFor(courseId);
	const saved = await db.transaction(async (tx) => {
		await lock(tx, id);
		const [row] = await tx
			.select()
			.from(exercises)
			.where(and(eq(exercises.roundId, id), eq(exercises.number, number)));
		if (!row || row.result) return null;
		const { content } = row;
		const checked = check(content, answer, rules);
		const change = {
			...{ answer, result: checked.result },
			...{ helped: row.helped || helped, answeredAt: new Date() }
		};
		await tx.update(exercises).set(change).where(eq(exercises.id, row.id));
		if (checked.result === 'wrong' && !content.again) {
			if (!round.clipId) await append(tx, id, [{ ...content, again: true }]);
			const mistake = content.fromCard ? null : mistakeIn(content, answer, checked);
			if (mistake) await tx.insert(mistakes).values({ courseId, ...mistake, why: content.why });
		}
		return { ...row, ...change, checked };
	});
	if (!saved) return null;
	const isRight = saved.result !== 'wrong';
	await recordEvidence(courseId, evidenceOf(round, saved, isRight));
	if (isRight && !saved.helped && !saved.content.again)
		await closeMistakes(courseId, saved.content.target.mistakes ?? []);
	if (!currentJob(roundJob(id))) await finishRound(id);
	return saved.checked;
}

/** An answer that was wrong, for somebody to judge once more. */
export async function findDisputed(round: Round, number: number) {
	const [row] = await db
		.select()
		.from(exercises)
		.where(and(eq(exercises.roundId, round.id), eq(exercises.number, number)));
	if (row?.result !== 'wrong' || row.answer === null || row.content.verdict) return null;
	return accept(row.content, row.answer) ? { exercise: row.content, answer: row.answer } : null;
}

const isCopy = (one: Exercise, other: Exercise) => {
	const plain = ({ again: _, ...content }: Exercise) => JSON.stringify(content);
	return Boolean(one.again) && plain(one) === plain(other);
};

/** Saves what came out of looking at it again. If they had a point, it is as if it had been right. */
export async function settleDispute(
	round: Round,
	number: number,
	{ isRight, why }: { isRight: boolean; why: string }
) {
	const { id, courseId } = round;
	const rules = await rulesFor(courseId);
	const row = await db.transaction(async (tx) => {
		await lock(tx, id);
		const rows = await tx.select().from(exercises).where(eq(exercises.roundId, id));
		const row = rows.find((one) => one.number === number);
		if (row?.result !== 'wrong' || row.answer === null) return null;
		const { content, answer } = row;
		const wider = isRight ? accept(content, answer) : null;
		const verdict = why || content.why;
		await tx
			.update(exercises)
			.set(wider ? { content: { ...wider, verdict }, result: 'right' } : { content: { ...content, verdict } })
			.where(eq(exercises.id, row.id));
		if (!wider) return null;
		const copies = rows.filter((one) => !one.result && isCopy(one.content, content));
		if (copies.length)
			await tx.delete(exercises).where(inArray(exercises.id, copies.map((copy) => copy.id)));
		const mistake = mistakeIn(content, answer, check(content, answer, rules));
		if (mistake)
			await tx.delete(mistakes).where(
				and(
					...[eq(mistakes.courseId, courseId), isNull(mistakes.messageId)],
					...[eq(mistakes.wrong, mistake.wrong), eq(mistakes.right, mistake.right)]
				)
			);
		return row;
	});
	if (!row) return;
	await recordEvidence(courseId, evidenceOf(round, row, true));
	if (!currentJob(roundJob(id))) await finishRound(id);
}

/** What went wrong in a round, as a new one. Null if there is nothing. */
export async function repeatRound(round: Round) {
	const wrong = (await listRows(round.id)).filter(
		({ result, content }) => result === 'wrong' && !content.again
	);
	if (!wrong.length) return null;
	const { courseId, unit, about, kind, mode } = round;
	const id = await createRound(courseId, { unit, about, kind, mode });
	await addExercises(id, wrong.map(({ content: { verdict: _, ...content } }) => content as Exercise));
	return id;
}

/** Stands for "what I got wrong" in place of a topic. */
export const YOUR_MISTAKES = 'Your mistakes';

export const titleOf = ({ about, unit, kind }: Pick<Round, 'about' | 'unit' | 'kind'>) =>
	about ||
	findUnit(unit)?.title ||
	PRACTICE_KINDS.find((one) => one.kind === kind)?.name ||
	'Practice';

/** The latest round of practice, if there is something left to do in it. */
export async function unfinishedRound(courseId: string) {
	const [round] = await db
		.select()
		.from(rounds)
		.where(and(eq(rounds.courseId, courseId), isNull(rounds.clipId)))
		.orderBy(desc(rounds.id))
		.limit(1);
	if (!round || round.finishedAt) return null;
	const rows = await listRows(round.id);
	const left = rows.filter(({ result }) => !result).length;
	if (!left && !currentJob(roundJob(round.id))) return null;
	return { id: round.id, title: titleOf(round), done: rows.length - left, total: rows.length };
}

/** The latest exercises of a course that were not about a clip, newest first. */
export async function recentExercises(courseId: string, limit: number) {
	const rows = await db
		.select({ content: exercises.content })
		.from(exercises)
		.innerJoin(rounds, eq(rounds.id, exercises.roundId))
		.where(and(eq(rounds.courseId, courseId), isNull(rounds.clipId)))
		.orderBy(desc(exercises.id))
		.limit(limit);
	return rows.map(({ content }) => content).filter(({ again }) => !again);
}
