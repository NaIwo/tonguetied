// Has the teacher answer people who talk, always the same things, to compare prompts:
//   node evals/talk.ts [out.json] [inWriting] [aloud] [spoken | halting | typed] [persona,persona | all] [model]
// Whoever is halting stops in the middle of the second thing they say, and goes on when it is being answered.
// Prints what they would hear and what they would only see, how long they wait for it, and what it costs.
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { eq } from 'drizzle-orm';
import { ALOUD, IN_WRITING } from '../src/lib/corrections.ts';
import { closeDb, db, migrate } from '../src/lib/server/db.ts';
import type { JobEvent } from '../src/lib/follow.ts';
import { followJob, jobFinished, lastFailure } from '../src/lib/server/jobs.ts';
import { explainedIn } from '../src/lib/server/learner.ts';
import { users } from '../src/lib/server/schema.ts';
import { createLesson, listMessages, saveOpening } from '../src/lib/server/teacher/lessons.ts';
import type { ReplySoFar } from '../src/lib/server/teacher/reply.ts';
import { getReady, lessonJob, putRight, sendMessage, takeBack } from '../src/lib/server/teacher/teacher.ts';
import { setCorrectionSettings, setModels } from '../src/lib/server/users.ts';
import { aloud } from '../src/lib/speech.ts';
import { costs, costTable } from './costs.ts';
import { enroll } from './enroll.ts';
import { PERSONAS } from './personas.ts';

/** As they are written down: with the mistakes, and here and there a word that only sounds the same. */
const TALKS: { persona: string; greeting: string; said: string[] }[] = [
	{
		persona: 'first-words',
		greeting: 'Cześć Robin! Wchodzisz rano do małej piekarni w Sewilli i sprzedawczyni mówi: **¡Buenos días!** Co jej odpowiesz?',
		said: ['Buenos días.', 'Ola, uno café por favor.', 'Nie wiem, jak to powiedzieć.', 'Jak powiedzieć sok pomarańczowy?']
	},
	{
		persona: 'on-the-path',
		greeting: 'Hi Robin! You are at a bus stop in Oviedo with your dog, and an old man asks: **¿Adónde fuisteis ayer?** What do you tell him?',
		said: ['Ayer yo fue a la montaña con mi perro.', 'Sí, hací muchas fotos y vi mi amiga Laura.', 'A sido un día muy bonito, pero mi perro estaba muy cansada.']
	},
	{
		persona: 'intermediate',
		greeting: 'Hallo Robin! Was hast du am Wochenende gemacht?',
		said: ['Ich habe nach Berlin gefahren, mit mein Bruder.', 'Wir haben ein Konzert besucht und danach sind wir essen gegangen.', 'Das Essen war gut, aber teuer. Wir haben fünfzig Euro bezahlen.']
	},
	{
		persona: 'polish',
		greeting: 'Hi Robin! You sit down in a small café in Kraków and the waiter asks: **Dzień dobry, co podać?** What do you say?',
		said: ['Dzień dobry. Ja chcę kawa z mleko, prosze.', 'Ile kosztuje dwa kawy?', 'Why is it kawę and not kawa?']
	},
	{
		persona: 'polish-german',
		greeting: 'Cześć, Robin! Jak poszła przeprowadzka?',
		said: [
			'Wczoraj ja kupowałem nowe łóżko, ale nie mam jeszcze szafę.',
			'Pomagali mi pięć osoby i czekaliśmy dwie godziny dla samochodu.',
			'Kiedy byłem mały, napisałem listy do babci każdy tydzień.'
		]
	}
];
const [out = '', inWriting = 'all', loud = 'matters', how = 'spoken', who = 'all', model = 'opus'] = process.argv.slice(2);

/** How long until the first word is there, until the first line, which can be read out, and until all of it. */
async function timesOf(key: string, began: number, linesOf: (text: string) => string[]) {
	const times: { word?: number; line?: number; all?: number } = {};
	let first = '';
	const lines = followJob(key).body?.pipeThrough(new TextDecoderStream()) ?? [];
	for await (const some of lines) {
		const events = some.trim().split('\n').map((line) => JSON.parse(line) as JobEvent<ReplySoFar>);
		const { text = '', isWhole = false } = events.findLast((event) => 'progress' in event)?.progress ?? {};
		const now = Math.round(performance.now() - began);
		if (text) times.word ??= now;
		if (isWhole) times.all ??= now;
		const lines = linesOf(text);
		if (lines.length > (isWhole ? 0 : 1)) times.line ??= now;
		if (times.line) first ||= lines[0] ?? '';
	}
	return `${times.word} / ${times.line} / ${times.all} "${first}"`;
}

await migrate();
const results = await Promise.all(
	TALKS.filter(({ persona }) => who === 'all' || who.split(',').includes(persona)).map(async ({ persona: name, greeting, said }) => {
		const persona = PERSONAS.find((one) => one.name === name);
		if (!persona) throw new Error(`Nobody is called ${name}`);
		const learner = await enroll(persona, `talk-${name}-${randomUUID().slice(0, 8)}`);
		await setCorrectionSettings(learner.userId, {
			correctsInWriting: IN_WRITING.find((one) => one === inWriting),
			correctsAloud: ALOUD.find((one) => one === loud)
		});
		await setModels(learner.userId, model, learner.helperModel);
		await saveOpening(learner.courseId, { greeting, ideas: [] });
		const { id } = await createLesson(learner.courseId);
		const waited: string[] = [];
		for (const text of said) {
			// While the teacher is heard, there is time to get ready for what comes next.
			if (how !== 'typed') await getReady(id);
			await sleep(3000);
			const halts = how === 'halting' && text === said[1];
			const half = text.slice(0, text.length / 2);
			let began = performance.now();
			await sendMessage(id, halts ? half : text, how === 'typed' ? undefined : { isAloud: true, takeId: randomUUID() });
			if (halts) {
				await sleep(1500);
				began = performance.now();
				await takeBack(id);
				await putRight(id, (await listMessages(id)).at(-1)?.id ?? '', text);
			}
			const heard = (text: string) => aloud(text, learner.learning.code, explainedIn(learner).code).map((line) => line.text);
			waited.push(await timesOf(lessonJob(id), began, heard));
			await jobFinished(lessonJob(id));
			const failure = lastFailure(lessonJob(id));
			if (failure) throw new Error(failure);
		}
		const conversation = await listMessages(id);
		const lines = conversation.map(({ author, text, corrections }) => {
			const notes = corrections.map(({ wrong, right, why, isHeld }) => `   ${isHeld ? '(held) ' : ''}${wrong} → ${right}: ${why}`);
			if (author === 'learner') return [`\n> ${text}`, ...notes].join('\n');
			const heard = aloud(text, learner.learning.code, explainedIn(learner).code);
			const spoken = heard.map(({ text, language }) => `[${language}] ${text}`).join(' ');
			const words = heard.map(({ text }) => text).join(' ').split(' ').length;
			return `${text}\n   HEARD (${words} words): ${spoken}`;
		});
		console.log(`\n# ${name}\n${lines.join('\n')}\n\nFirst word / line / all of it after (ms), and the first line:\n${waited.join('\n')}\n${costTable(costs.get(learner.userId) ?? [])}`);
		await db.delete(users).where(eq(users.id, learner.userId));
		return { persona: name, conversation };
	})
);
if (out) writeFileSync(out, JSON.stringify(results, null, '\t'));
await closeDb();
