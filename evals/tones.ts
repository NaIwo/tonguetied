// Tries out how voices are told to say something: recordings, texts and a teacher who answers aloud,
// with the cues where a voice gets them. For somebody to read, as only taste tells whether there are
// too many. One request each, and no voice is bought. In Docker:
//   docker compose -f compose.dev.yaml run --rm app node evals/tones.ts [italian|further|spanish…] [clip|story|dialogue|talk…]
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { Kind } from '../src/lib/reading.ts';
import { closeDb, db, migrate } from '../src/lib/server/db.ts';
import { followJob, jobFinished, lastFailure } from '../src/lib/server/jobs.ts';
import { explainedIn, type Learner } from '../src/lib/server/learner.ts';
import { findClip } from '../src/lib/server/listening/store.ts';
import { askForClip, clipJob } from '../src/lib/server/listening/writer.ts';
import { addText } from '../src/lib/server/reading/store.ts';
import { startWriting, textJob } from '../src/lib/server/reading/writer.ts';
import { textPages, users } from '../src/lib/server/schema.ts';
import { createLesson, listMessages, saveOpening } from '../src/lib/server/teacher/lessons.ts';
import { lessonJob, sendMessage } from '../src/lib/server/teacher/teacher.ts';
import { saveKey } from '../src/lib/server/voice/natural.ts';
import { aloud } from '../src/lib/speech.ts';
import { GOOD_KEY, startFakeElevenLabs } from '../src/test/fake-elevenlabs.ts';
import { enroll } from './enroll.ts';
import type { Persona } from './personas.ts';

type Case = Pick<Persona, 'native' | 'learning' | 'level' | 'style'> & {
	clip: string;
	story: string;
	dialogue: string;
	greeting: string;
	said: string;
};
const CASES: Record<string, Case> = {
	italian: {
		...{ native: 'pl', learning: 'it', level: 'A1', style: 'warm' },
		clip: 'a lost suitcase',
		story: 'an old man and his neighbour’s dog',
		dialogue: 'who pays the bill',
		greeting: 'Cześć! Co robisz dziś wieczorem?',
		said: 'Oggi sono molto triste, il mio gatto è malato.'
	},
	further: {
		...{ native: 'pl', learning: 'it', level: 'B1', style: 'cheeky' },
		clip: 'a flatmate who never cleans',
		story: 'a wedding that does not go as planned',
		dialogue: 'selling grandfather’s car',
		greeting: 'Ciao! Allora, com’è andato l’esame di guida?',
		said: 'L’ho passato! Ma ho parcheggiato la macchina sopra il piede dell’esaminatore.'
	},
	spanish: {
		...{ native: 'pl', learning: 'es', level: 'A2', style: 'direct' },
		clip: 'a surprise party',
		story: 'a letter that arrives twenty years late',
		dialogue: 'a hotel without the booked room',
		greeting: '¡Hola! ¿Qué hiciste el fin de semana?',
		said: 'Fui a la playa y perdí las llaves de casa y el móvil.'
	}
};

const check = (job: string) => {
	const failure = lastFailure(job);
	if (failure) throw new Error(failure);
};

async function clip(learner: Learner, { clip: about }: Case) {
	const id = await askForClip(learner, { about, form: null, unit: null, kind: 'none' });
	await jobFinished(clipJob(id));
	check(clipJob(id));
	const written = await findClip(learner.courseId, id);
	return [
		`${written?.title}: ${written?.situation}`,
		...(written?.lines ?? []).map(({ speaker, text, tone }) => `${speaker}: ${tone ? `[${tone}] ` : ''}${text}`)
	].join('\n');
}

async function text({ courseId }: Learner, about: string, kind: Kind) {
	const request = { about, kind, length: 'medium' } as const;
	const id = await addText(courseId, request);
	startWriting({ id, courseId, request });
	await jobFinished(textJob(id));
	check(textJob(id));
	const pages = await db.select().from(textPages).where(eq(textPages.textId, id)).orderBy(textPages.number);
	return pages
		.map(({ body, tones }) =>
			tones.reduceRight((all, { start, tone }) => `${all.slice(0, start)}[${tone}] ${all.slice(start)}`, body)
		)
		.join('\n\n');
}

async function talk(learner: Learner, { greeting, said }: Case) {
	await saveOpening(learner.courseId, { greeting, ideas: [] });
	const { id } = await createLesson(learner.courseId);
	await sendMessage(id, said, { isAloud: true, takeId: randomUUID() });
	const events = await followJob(lessonJob(id)).text();
	const tone = /"tone":"([a-z ]+)"/.exec(events)?.[1] ?? '';
	check(lessonJob(id));
	const reply = (await listMessages(id)).at(-1)?.text ?? '';
	const lines = aloud(reply, learner.learning.code, explainedIn(learner).code, tone);
	return `> ${said}\n${lines.map(({ text, tone }) => `${tone ? `[${tone}] ` : ''}${text}`).join(' | ')}`;
}

const KINDS = {
	clip,
	story: (learner: Learner, { story }: Case) => text(learner, story, 'story'),
	dialogue: (learner: Learner, { dialogue }: Case) => text(learner, dialogue, 'dialogue'),
	talk
};

const natural = await startFakeElevenLabs();
process.env.ELEVENLABS_URL = natural.url;
process.env.TONGUETIED_SECRET ??= randomUUID();
await migrate();
const wanted = process.argv.slice(2);
const isWanted = (name: string, all: object) =>
	wanted.includes(name) || !Object.keys(all).some((one) => wanted.includes(one));
for (const [name, one] of Object.entries(CASES).filter(([name]) => isWanted(name, CASES))) {
	const persona = { ...one, name, topic: '', turns: 0, acts: '', expect: [], followPath: false };
	const learner = await enroll(persona, `tones-${name}`);
	await saveKey(learner.userId, GOOD_KEY, one.learning);
	const kinds = Object.entries(KINDS).filter(([kind]) => isWanted(kind, KINDS));
	const tried = await Promise.all(
		kinds.map(async ([kind, write]) => `\n# ${name} ${one.level}, ${kind}\n\n${await write(learner, one).catch(String)}`)
	);
	console.log(tried.join('\n'));
	await db.delete(users).where(eq(users.id, learner.userId));
}
await natural.close();
await closeDb();
