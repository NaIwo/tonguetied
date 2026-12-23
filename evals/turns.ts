// Has the teacher answer at the same places of the same lessons with different prompts, as whole
// lessons differ more by chance than by their prompts. First `EVAL_OUT=lessons npm run eval`, then
//   node evals/turns.ts lessons before.json [persona… | tuning | check]
//   node evals/turns.ts lessons after.json …     (with the prompts changed)
//   node evals/compare.ts before.json after.json
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { eq } from 'drizzle-orm';
import { closeDb, db, migrate } from '../src/lib/server/db.ts';
import { jobFinished, lastFailure } from '../src/lib/server/jobs.ts';
import { getPath } from '../src/lib/server/path.ts';
import { messages, mistakes, users } from '../src/lib/server/schema.ts';
import {
	createLesson,
	listMessages,
	type Message
} from '../src/lib/server/teacher/lessons.ts';
import { lessonJob, startReply } from '../src/lib/server/teacher/teacher.ts';
import { costs, costTable } from './costs.ts';
import { enroll } from './enroll.ts';
import { choose, type Persona } from './personas.ts';

export type Turn = { persona: string; soFar: Message[]; answer: Message; corrections: Message['corrections'] };

async function answer(persona: Persona, lesson: Message[], at: number): Promise<Turn> {
	const username = `eval-${persona.name}-${at}`;
	const learner = await enroll(persona, username);
	const { unit } = await getPath(learner);
	const { id } = await createLesson(learner.courseId, learner.followPath ? unit?.id : null);
	const soFar = lesson.slice(0, at + 1);
	for (const [index, { author, text, corrections }] of soFar.entries()) {
		const [message] = await db.insert(messages).values({ lessonId: id, author, text }).returning();
		// The last one is still to be corrected.
		if (index < at && message && corrections.length)
			await db
				.insert(mistakes)
				.values(corrections.map((item) => ({ courseId: learner.courseId, messageId: message.id, ...item })));
	}
	startReply(id);
	await jobFinished(lessonJob(id));
	const failure = lastFailure(lessonJob(id));
	if (failure) throw new Error(failure);
	const [question, reply] = (await listMessages(id)).slice(-2);
	if (!question || !reply) throw new Error('No answer');
	console.log(`${persona.name} ${at}\n${costTable(costs.get(learner.userId) ?? [])}`);
	await db.delete(users).where(eq(users.id, learner.userId));
	return { persona: persona.name, soFar, answer: reply, corrections: question.corrections };
}

await migrate();
const [folder = '', out = '', ...wanted] = process.argv.slice(2);
const turns = await Promise.all(
	choose(wanted).flatMap((persona) => {
		const file = `${folder}/${persona.name}.json`;
		if (!existsSync(file)) return [];
		const lesson: Message[] = JSON.parse(readFileSync(file, 'utf8'));
		const places = lesson.flatMap(({ author }, index) => (author === 'learner' ? [index] : []));
		return places.filter((_, turn) => turn % 2).map((at) => answer(persona, lesson, at));
	})
);
writeFileSync(out, JSON.stringify(turns, null, '\t'));
await closeDb();
