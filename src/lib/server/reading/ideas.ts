// What stands on the shelves of Read: titles that Claude thinks of in the background, a stock for each
// section, and ours for as long as there are none.
import { eq, sql } from 'drizzle-orm';
import { isDrawing } from '../../drawings.ts';
import { SECTIONS, type Idea, type Section } from '../../reading.ts';
import { askClaude, ClaudeError, explainFailure } from '../claude.ts';
import { db } from '../db.ts';
import { currentJob, hasJustFailed, startJob } from '../jobs.ts';
import { describeLearner, isCurrent, type Learner } from '../learner.ts';
import { claudeLimit } from '../limits.ts';
import { courses, texts, type Shelves } from '../schema.ts';
import { oursFor } from './covers.ts';
import { IDEAS_SCHEMA, ideasPrompt } from './prompts.ts';

/** So many covers stand in a section. */
export const SHOWN = 4;
const TITLE_MAX = 100;

export const ideasJob = (courseId: string, kind: Section) => `ideas:${courseId}:${kind}`;
/** The kind of a job that somebody waits for, as they have asked for others. */
export const ASKED = 'other ideas';

/** Before there were sections, it was a list. */
const shelvesIn = (saved: Shelves | null | undefined) => (Array.isArray(saved) ? {} : (saved ?? {}));

export async function getShelves(courseId: string): Promise<Shelves> {
	const [course] = await db.select({ ideas: courses.textIdeas }).from(courses).where(eq(courses.id, courseId));
	return shelvesIn(course?.ideas);
}

/** A shelf may be changed from two sides, as by a job that ends when a title is taken. */
const change = (courseId: string, kind: Section, to: (stock: Idea[]) => Idea[]) =>
	db.transaction(async (tx) => {
		const [course] = await tx
			.select({ ideas: courses.textIdeas })
			.from(courses)
			.where(eq(courses.id, courseId))
			.for('update');
		if (!course) return;
		const shelves = shelvesIn(course.ideas);
		const textIdeas = { ...shelves, [kind]: to(shelves[kind] ?? []) };
		await tx.update(courses).set({ textIdeas }).where(eq(courses.id, courseId));
	});

const without = (ideas: Idea[], gone: string[]) => ideas.filter(({ title }) => !gone.includes(title));

/** What they have had written for them already. */
async function listTaken(courseId: string) {
	const rows = await db
		.selectDistinct({ about: sql<string | null>`${texts.request} ->> 'about'` })
		.from(texts)
		.where(eq(texts.courseId, courseId));
	return rows.flatMap(({ about }) => about ?? []);
}

/** All there is for a section, those to show in front. Ours stand in where there are too few. */
export async function listIdeas({ courseId, level }: Learner): Promise<Record<Section, Idea[]>> {
	const [shelves, taken] = await Promise.all([getShelves(courseId), listTaken(courseId)]);
	const all = SECTIONS.map(({ kind }) => {
		const stock = shelves[kind] ?? [];
		return [kind, stock.length < SHOWN ? [...stock, ...without(oursFor(level, kind), taken)] : stock];
	});
	return Object.fromEntries(all) as Record<Section, Idea[]>;
}

/** Somebody has it written, so it leaves its shelf. */
export async function dropIdea(courseId: string, title: string) {
	const shelves = await getShelves(courseId);
	for (const { kind } of SECTIONS)
		if (shelves[kind]?.some((idea) => idea.title === title))
			await change(courseId, kind, (stock) => without(stock, [title]));
}

/** Has titles thought of for every section that is running out of them. */
export async function ensureIdeas(learner: Learner) {
	const { courseId, userId } = learner;
	const shelves = await getShelves(courseId);
	for (const { kind } of SECTIONS) {
		const key = ideasJob(courseId, kind);
		if ((shelves[kind]?.length ?? 0) >= SHOWN || currentJob(key) || hasJustFailed(key)) continue;
		if (claudeLimit.hit(userId)) startIdeas(learner, kind);
	}
}

/**
 * Others in place of those that are shown: at once if there are enough, and then the stock is filled up
 * again. Otherwise these stay until there are others. Null if they have asked for too much.
 */
export async function renewIdeas(learner: Learner, kind: Section): Promise<'there' | 'awaited' | null> {
	const { courseId, userId } = learner;
	const stock = (await getShelves(courseId))[kind] ?? [];
	const shown = stock.slice(0, SHOWN).map(({ title }) => title);
	const areThere = stock.length >= 2 * SHOWN;
	if (areThere) await change(courseId, kind, (now) => without(now, shown));
	const what = areThere ? 'there' : 'awaited';
	if (currentJob(ideasJob(courseId, kind))) return what;
	if (!claudeLimit.hit(userId)) return areThere ? what : null;
	startIdeas(learner, kind, shown, areThere ? 'ideas' : ASKED);
	return what;
}

function startIdeas(learner: Learner, kind: Section, unwanted: string[] = [], job = 'ideas') {
	const { courseId, userId, teacherModel } = learner;
	startJob(
		ideasJob(courseId, kind),
		job,
		async () => {
			const stock = (await getShelves(courseId))[kind] ?? [];
			const known = [...new Set([...unwanted, ...stock.map(({ title }) => title)])];
			const { data } = await askClaude({
				...{ user: userId, task: 'text-ideas', effort: 'low', once: true, thinks: false },
				// They are few and short, and the better model has far better ones.
				model: teacherModel,
				system: ideasPrompt(learner, kind),
				prompt: [
					await describeLearner(learner),
					known.length && `[Titles they have seen already; nothing like them]\n${known.join('\n')}`
				]
					.filter(Boolean)
					.join('\n\n'),
				schema: IDEAS_SCHEMA
			});
			// One of them may have been written in the meantime.
			const taken = await listTaken(courseId);
			const ideas = (data as { ideas: { title: string; drawing: string }[] }).ideas.flatMap((idea): Idea[] => {
				const title = idea.title.replace(/\s+/g, ' ').trim();
				const isNew = title && title.length <= TITLE_MAX && !known.includes(title) && !taken.includes(title);
				return isNew ? [{ title, drawing: isDrawing(idea.drawing) ? idea.drawing : 'book' }] : [];
			});
			// As a failure, or the page would ask again each time it is opened.
			if (!ideas.length) throw new ClaudeError('failed', 'There were no ideas');
			// If not, the next visit asks again.
			if (await isCurrent(learner)) await change(courseId, kind, (now) => [...without(now, unwanted), ...ideas]);
		},
		explainFailure
	);
}
