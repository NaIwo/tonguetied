// Plays scenes with the teacher, always saying the same things, to compare prompts:
//   node evals/scenes.ts [id of a scene …]
// It has to speak first, stay in its part and at the level, help whoever is stuck, and keep the mistakes for
// the list. Prints the scenes and what they cost.
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { Level } from '../src/lib/levels.ts';
import { closeDb, db, migrate } from '../src/lib/server/db.ts';
import { jobFinished, lastFailure } from '../src/lib/server/jobs.ts';
import { users } from '../src/lib/server/schema.ts';
import { listMessages } from '../src/lib/server/teacher/lessons.ts';
import { lessonJob, sendMessage, talkAbout } from '../src/lib/server/teacher/teacher.ts';
import { costs, costTable } from './costs.ts';
import { enroll } from './enroll.ts';

const SCENES: { id: string; level: Level; learning: string; said: string[] }[] = [
	{ id: 'bar', level: 'A1', learning: 'it', said: ['Buongiorno, voglio uno cappuccino.', 'Nie wiem, jak powiedzieć, że wolę coś bez mleka.'] },
	{ id: 'ticket', level: 'A1', learning: 'es', said: ['Hola, un billete para Sevilla, por favor. A las diez.'] },
	{ id: 'noise', level: 'B1', learning: 'de', said: ['Guten Abend. Ich kann nicht schlafen, weil die Leute neben mir sind sehr laut.', 'Nein, danke. Ich muss um sechs Uhr aufstehen. Können Sie mit denen sprechen?'] },
	{ id: 'mixup', level: 'B1', learning: 'es', said: ['¿Qué dices? Yo te esperé en la puerta del cine, como hemos dicho.'] }
];

const wanted = process.argv.slice(2);
await migrate();
await Promise.all(
	SCENES.filter(({ id }) => !wanted.length || wanted.includes(id)).map(async ({ id: scene, level, learning, said }) => {
		const nobody = { name: scene, topic: '', turns: 0, acts: '', expect: [] };
		const learner = await enroll({ ...nobody, native: 'pl', learning, level, style: 'warm' }, `scene-${scene}-${randomUUID().slice(0, 8)}`);
		const id = await talkAbout(learner, { kind: 'scene', id: scene }, false);
		const answered = async () => {
			await jobFinished(lessonJob(id));
			const failure = lastFailure(lessonJob(id));
			if (failure) throw new Error(failure);
		};
		await answered();
		for (const text of said) {
			await sendMessage(id, text);
			await answered();
		}
		const lines = (await listMessages(id)).map(({ author, text, corrections }) => {
			const notes = corrections.map(({ wrong, right, why }) => `   ${wrong} → ${right}: ${why}`);
			return author === 'learner' ? [`\n> ${text}`, ...notes].join('\n') : `\n${text}`;
		});
		console.log(`\n# ${scene}, ${level}\n${lines.join('\n')}\n\n${costTable(costs.get(learner.userId) ?? [])}`);
		await db.delete(users).where(eq(users.id, learner.userId));
	})
);
await closeDb();
