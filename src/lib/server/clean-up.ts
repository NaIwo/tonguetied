// Deletes what nobody can use any more, when the app starts and once a day.
import { and, isNotNull, lt } from 'drizzle-orm';
import { tidyAnswers } from './answers.ts';
import { deleteSessions } from './claude.ts';
import { db } from './db.ts';
import { describeError } from './log.ts';
import { hardWords, imports, reviews } from './schema.ts';

const DAY = 24 * 60 * 60_000;
const SESSIONS_KEPT = 30 * DAY;
const IMPORTS_KEPT = 7 * DAY;
/** An answer can be taken back on the same day, wherever that is. */
const UNDO_KEPT = 2 * DAY;
/** Nobody has said the word for this long, or whoever listens may know better by now. */
const HARD_WORDS_KEPT = 120 * DAY;

export async function cleanUp(now = Date.now()) {
	const before = (kept: number) => new Date(now - kept);
	await db.delete(imports).where(lt(imports.createdAt, before(IMPORTS_KEPT)));
	await db.delete(hardWords).where(lt(hardWords.updatedAt, before(HARD_WORDS_KEPT)));
	await db
		.update(reviews)
		.set({ before: null })
		.where(and(lt(reviews.at, before(UNDO_KEPT)), isNotNull(reviews.before)));
	await tidyAnswers();
	await deleteSessions(({ usedAt }) => usedAt < before(SESSIONS_KEPT));
}

export function keepClean() {
	const run = () => cleanUp().catch((error: unknown) => console.error(describeError(error)));
	void run();
	setInterval(run, DAY).unref();
}
