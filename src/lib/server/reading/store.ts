// The texts of a course, their pages, and what has been explained and asked on each of them.
import { and, asc, count, desc, eq, gt, isNull, ne, sql, type SQL } from 'drizzle-orm';
import type { Gloss, NoteKind } from '../../reading.ts';
import { db } from '../db.ts';
import { notes, textPages, texts, type TextRequest } from '../schema.ts';
import { takeCues } from '../tones.ts';
import { chunks, isId, type Course } from '../words/store.ts';
import { pagesOf } from './layout.ts';

export type Text = typeof texts.$inferSelect;
export type TextPage = typeof textPages.$inferSelect;
export type Note = typeof notes.$inferSelect;

/** With how many pages there are; none while a text is still being written. */
const textsWhere = (which: SQL | undefined) =>
	db
		.select({
			...{ id: texts.id, title: texts.title, unit: texts.unit, position: texts.position },
			...{ createdAt: texts.createdAt, pages: count(textPages.id) },
			...{ readAt: texts.readAt, finishedAt: texts.finishedAt },
			opening: sql<string>`coalesce(max(left(${textPages.body}, 160)) filter (where ${textPages.number} = 1), '')`
		})
		.from(texts)
		.leftJoin(textPages, eq(textPages.textId, texts.id))
		.where(which)
		.groupBy(texts.id)
		.orderBy(desc(texts.id));

export const listTexts = (courseId: string) => textsWhere(eq(texts.courseId, courseId));

const usedAt = sql`coalesce(${texts.readAt}, ${texts.createdAt})`;

/** The one they were reading last or have just got, unless that was before `since`. */
export async function unfinishedText(courseId: string, since: Date) {
	const latest = db
		.select({ id: texts.id })
		.from(texts)
		.where(
			and(
				eq(texts.courseId, courseId),
				ne(texts.title, ''),
				isNull(texts.finishedAt),
				gt(usedAt, since.toISOString())
			)
		)
		.orderBy(desc(usedAt))
		.limit(1);
	return (await textsWhere(eq(texts.id, latest)))[0] ?? null;
}

export async function findText(courseId: string, id: string): Promise<Text | null> {
	if (!isId(id)) return null;
	const [text] = await db
		.select()
		.from(texts)
		.where(and(eq(texts.id, id), eq(texts.courseId, courseId)));
	return text ?? null;
}

export const countPages = (textId: string) => db.$count(textPages, eq(textPages.textId, textId));

const PAGES_MAX = 100_000;

export async function getPage(textId: string, number: number) {
	if (!(Number.isInteger(number) && number >= 1 && number <= PAGES_MAX)) return null;
	const [page] = await db
		.select()
		.from(textPages)
		.where(and(eq(textPages.textId, textId), eq(textPages.number, number)));
	return page ?? null;
}

/** The whole text again. */
export async function getBody(textId: string) {
	const pages = await db
		.select({ body: textPages.body })
		.from(textPages)
		.where(eq(textPages.textId, textId))
		.orderBy(asc(textPages.number));
	return pages.map(({ body }) => body).join('\n\n');
}

/** A text that does not have any words yet. */
export async function addText(
	courseId: string,
	request: TextRequest | null = null,
	unit: string | null = null
) {
	const [text] = await db.insert(texts).values({ courseId, request, unit }).returning({ id: texts.id });
	if (!text) throw new Error('The text was not saved');
	return text.id;
}

type Words = {
	title: string;
	body: string;
	sources?: string[];
	/** Whether there are cues for a voice in it. Brackets that people bring stay. */
	hasCues?: boolean;
};

/** Gives a text its words. Does nothing if it has some, or was deleted in the meantime. */
export const fillText = (
	id: string,
	{ learning }: Course,
	{ title, body, sources, hasCues = false }: Words
) =>
	db.transaction(async (tx) => {
		const [text] = await tx.select({ id: texts.id }).from(texts).where(eq(texts.id, id)).for('update');
		if (!text || (await tx.$count(textPages, eq(textPages.textId, id)))) return;
		await tx.update(texts).set({ title: title || 'Text', sources }).where(eq(texts.id, id));
		const pages = pagesOf(body, learning.code).map((page, index) => {
			const { text: body, cues: tones } = hasCues ? takeCues(page) : { text: page, cues: [] };
			return { textId: id, number: index + 1, body, tones };
		});
		for (const part of chunks(pages)) await tx.insert(textPages).values(part);
	});

/** Where a text that somebody has brought is from. */
export const setSources = (id: string, sources: string[]) =>
	db.update(texts).set({ sources }).where(eq(texts.id, id));

export const setPosition = (id: string, position: number) =>
	db.update(texts).set({ position, readAt: new Date() }).where(eq(texts.id, id));

export const finishText = (id: string) =>
	db.update(texts).set({ finishedAt: new Date() }).where(eq(texts.id, id));

export async function deleteText(courseId: string, id: string) {
	if (isId(id)) await db.delete(texts).where(and(eq(texts.id, id), eq(texts.courseId, courseId)));
}

/** Adds to what is there already, as single words may be asked for while Claude goes through all. */
export function addGlosses(pageId: string, added: Gloss[], isExplained = false) {
	const glosses = JSON.stringify(added);
	return db
		.update(textPages)
		.set({
			glosses: sql`${textPages.glosses} || ${glosses}::jsonb`,
			...(isExplained && { isExplained })
		})
		// The same only once, also when two devices ask for it.
		.where(
			and(
				eq(textPages.id, pageId),
				isExplained
					? eq(textPages.isExplained, false)
					: sql`not ${textPages.glosses} @> ${glosses}::jsonb`
			)
		);
}

export const listNotes = (pageId: string): Promise<Note[]> =>
	db.select().from(notes).where(eq(notes.pageId, pageId)).orderBy(asc(notes.id));

export type NewNote = { start: number; quote: string; kind: NoteKind; question: string };

export async function addNote(pageId: string, note: NewNote) {
	const [added] = await db.insert(notes).values({ pageId, ...note }).returning({ id: notes.id });
	if (!added) throw new Error('The question was not saved');
	return added.id;
}

export const removeNote = (pageId: string, id: string) =>
	db.delete(notes).where(and(eq(notes.id, id), eq(notes.pageId, pageId)));
