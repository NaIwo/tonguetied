// Has the teacher answer people who talk, always the same things, to compare prompts:
//   node evals/talk.ts [out.json] [inWriting] [aloud] [spoken | typed]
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
import { getReady, lessonJob, sendMessage } from '../src/lib/server/teacher/teacher.ts';
import { setCorrectionSettings } from '../src/lib/server/users.ts';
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
const [out = '', inWriting = 'all', loud = 'matters', how = 'spoken'] = process.argv.slice(2);

/** How long until the first word is there, and until the first sentence, which can be read out. */
async function timesOf(key: string) {
	const began = performance.now();
	const times: { word?: number; sentence?: number } = {};
	const lines = followJob(key).body?.pipeThrough(new TextDecoderStream()) ?? [];
	for await (const some of lines) {
		const events = some.trim().split('\n').map((line) => JSON.parse(line) as JobEvent<ReplySoFar>);
		const text = events.findLast((event) => 'progress' in event)?.progress?.text ?? '';
		const now = Math.round(performance.now() - began);
		if (text) times.word ??= now;
		if (/[.!?…]\S*\s/.test(text)) times.sentence ??= now;
	}
	return times;
}

await migrate();
const results = await Promise.all(
	TALKS.map(async ({ persona: name, greeting, said }) => {
		const persona = PERSONAS.find((one) => one.name === name);
		if (!persona) throw new Error(`Nobody is called ${name}`);
		const learner = await enroll(persona, `talk-${name}-${randomUUID().slice(0, 8)}`);
		await setCorrectionSettings(learner.userId, {
			correctsInWriting: IN_WRITING.find((one) => one === inWriting),
			correctsAloud: ALOUD.find((one) => one === loud)
		});
		await saveOpening(learner.courseId, { greeting, ideas: [] });
		const { id } = await createLesson(learner.courseId);
		const waited: string[] = [];
		for (const text of said) {
			// While the teacher is heard, there is time to get ready for what comes next.
			if (how !== 'typed') await getReady(id);
			await sleep(3000);
			await sendMessage(id, text, how === 'typed' ? undefined : { isAloud: true, takeId: randomUUID() });
			const { word, sentence } = await timesOf(lessonJob(id));
			waited.push(`${word} / ${sentence}`);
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
		console.log(`\n# ${name}\n${lines.join('\n')}\n\nFirst word / sentence after (ms): ${waited.join(', ')}\n${costTable(costs.get(learner.userId) ?? [])}`);
		await db.delete(users).where(eq(users.id, learner.userId));
		return { persona: name, conversation };
	})
);
if (out) writeFileSync(out, JSON.stringify(results, null, '\t'));
await closeDb();
