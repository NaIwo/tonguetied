// Keeps what Claude has answered, so that nobody waits or pays for the same answer twice. Knows nothing
// about what is asked. An answer belongs to its question with everything it depends on, instructions
// and model too, so that changing a prompt makes the old answers void. What has to be new every time,
// such as lessons, ideas and exercises, never comes from here. Nobody gets an answer that somebody else
// has asked for: it would come at once, and so tell them what others ask.
import { createHash } from 'node:crypto';
import { and, eq, gt, inArray, isNull, lt, or, sql } from 'drizzle-orm';
import { askClaude, type ClaudeAnswer, type ClaudeRequest } from './claude.ts';
import { db } from './db.ts';
import { describeError } from './log.ts';
import { answers } from './schema.ts';

export type Question = {
	/** Everything that the answer depends on. */
	about: unknown[];
	/** Whom it is for, and gone with. */
	courseId: string;
};

const sha256 = (data: string | Uint8Array) => createHash('sha256').update(data).digest('hex');
const keyOf = ({ about, courseId }: Question) => sha256(JSON.stringify([courseId, ...about]));

const isFresh = () => or(isNull(answers.expiresAt), gt(answers.expiresAt, sql`now()`));

/** What is known, in the order of the questions. */
export async function recall<T>(questions: Question[]): Promise<(T | undefined)[]> {
	if (!questions.length) return [];
	const keys = questions.map(keyOf);
	const rows = await db
		.select({ key: answers.key, answer: answers.answer })
		.from(answers)
		.where(and(inArray(answers.key, keys), isFresh()));
	const found = new Map(rows.map(({ key, answer }) => [key, answer as T]));
	// Once a day is enough to know what is still used.
	if (found.size)
		void db
			.update(answers)
			.set({ usedAt: sql`now()` })
			.where(and(inArray(answers.key, [...found.keys()]), lt(answers.usedAt, sql`now() - interval '1 day'`)))
			.catch(() => {});
	return keys.map((key) => found.get(key));
}

/** What an answer has something of. When people delete that, the answer goes too. */
export type Origin = { textId?: string | null; lessonId?: string | null };
export type Answered = { question: Question; answer: unknown; until?: Date; from?: Origin };

const AT_ONCE = 500;
/** So many new ones may come before it is time to look whether they are too many. */
const TIDY_AFTER = 200;
let added = 0;

export async function remember(all: Answered[]) {
	const values = new Map(
		all.map(({ question, answer, until, from: { textId = null, lessonId = null } = {} }) => {
			const key = keyOf(question);
			const { courseId } = question;
			return [key, { key, courseId, textId, lessonId, answer, expiresAt: until ?? null }] as const;
		})
	);
	try {
		for (let rest = [...values.values()]; rest.length; rest = rest.slice(AT_ONCE))
			await db
				.insert(answers)
				.values(rest.slice(0, AT_ONCE))
				.onConflictDoUpdate({
					target: answers.key,
					set: {
						answer: sql`excluded.answer`,
						textId: sql`excluded.text_id`,
						lessonId: sql`excluded.lesson_id`,
						expiresAt: sql`excluded.expires_at`,
						usedAt: sql`now()`
					}
				});
		added += values.size;
		if (added < TIDY_AFTER) return;
		added = 0;
		await tidyAnswers();
	} catch (error) {
		// What it is about may be gone. An answer is worth more than keeping it.
		console.error(describeError(error));
	}
}

const MB = 1024 * 1024;

/** Drops what is void, and what nobody has asked for the longest time if there is too much. */
export async function tidyAnswers(max = 100 * MB) {
	await db.delete(answers).where(lt(answers.expiresAt, sql`now()`));
	await db.execute(sql`
		delete from ${answers} where key in (
			select key from (
				select key, sum(pg_column_size(answer) + 200) over (order by used_at desc, key) as total from ${answers}
			) as latest where total > ${max}
		)`);
}

const asking = new Map<string, Promise<unknown>>();

/**
 * Lets one ask, while the others with any of the same questions wait. So `work` has to look first
 * whether the answer is there by now.
 */
export async function inTurn<T>(questions: Question[], work: () => Promise<T>): Promise<T> {
	const keys = [...new Set(questions.map(keyOf))];
	const others = () => keys.flatMap((key) => asking.get(key) ?? []);
	while (others().length) await Promise.allSettled(others());
	const mine = work();
	for (const key of keys) asking.set(key, mine);
	try {
		return await mine;
	} finally {
		for (const key of keys) asking.delete(key);
	}
}

/** In milliseconds. What was looked up on the web may have changed since. */
const LOOKED_UP_KEPT = 7 * 24 * 60 * 60_000;
type Kept = Pick<ClaudeAnswer, 'text' | 'data' | 'sources'>;

function questionOf(courseId: string, request: ClaudeRequest): Question {
	const { task, model, effort, thinks, system, prompt, schema, web, files = [] } = request;
	const pictures = files.map(({ type, data }) => [type, sha256(data)]);
	return { about: [task, model, effort, thinks, system, prompt, schema, Boolean(web), pictures], courseId };
}

/** What `askOnce` knows already, in the order of the requests. */
export const recallOnce = (courseId: string, requests: ClaudeRequest[]) =>
	recall<Kept>(requests.map((request) => questionOf(courseId, request)));

/**
 * Asks Claude, unless the very same has been asked for this course before. `isGood` says whether an
 * answer is one, as a failure is never kept.
 */
export function askOnce(
	courseId: string,
	request: ClaudeRequest,
	isGood: (answer: Kept) => boolean,
	from?: Origin
): Promise<Kept> {
	const question = questionOf(courseId, request);
	return inTurn([question], async () => {
		const [known] = await recall<Kept>([question]);
		if (known) {
			request.onText?.(known.text);
			return known;
		}
		const { text, data, sources, hasSearched } = await askClaude(request);
		const answer = { text, data, sources };
		const until = hasSearched ? new Date(Date.now() + LOOKED_UP_KEPT) : undefined;
		if (isGood(answer)) await remember([{ question, answer, until, from }]);
		return answer;
	});
}
