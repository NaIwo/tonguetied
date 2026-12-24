// Tries out guided lessons. Has them written for a few learners and kept under a name, prints them for
// people to read, lets somebody who knows nothing take the talk after one, and has another Claude compare
// what was kept under two names, without knowing which is which. One request for each lesson, one for
// each comparison, and two for each turn of a talk. In Docker:
//   docker compose -f compose.dev.yaml run --rm app node evals/learn.ts …
//   … write NAME [cases…]
//   … show NAME [cases…]
//   … judge NAME,NAME [cases…]
//   … talk NAME CASE [turns]
// JUDGE=opus takes another judge.
import { eq } from 'drizzle-orm';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Exercise } from '../src/lib/exercises/types.ts';
import type { GuidePart } from '../src/lib/learn.ts';
import { askClaude, trackUsage } from '../src/lib/server/claude.ts';
import { closeDb, db, migrate } from '../src/lib/server/db.ts';
import { jobFinished, jobProgress, lastFailure } from '../src/lib/server/jobs.ts';
import { currentLearner } from '../src/lib/server/learner.ts';
import {
	addGuide,
	addParts,
	emptyGuide,
	findGuide,
	guideJob,
	questionsIn
} from '../src/lib/server/learn/store.ts';
import { askForGuide, type GuideSoFar } from '../src/lib/server/learn/writer.ts';
import { findUnit } from '../src/lib/path.ts';
import { chooseUnit } from '../src/lib/server/path.ts';
import { describeExercise } from '../src/lib/server/practice/prompts.ts';
import { guides, users } from '../src/lib/server/schema.ts';
import { listMessages } from '../src/lib/server/teacher/lessons.ts';
import { beginLesson, lessonJob, sendMessage, startOpening, openingJob } from '../src/lib/server/teacher/teacher.ts';
import { enroll } from './enroll.ts';

type Case = { native: string; learning: string; level?: 'A1' | 'A2' | 'B1' | 'B2'; unit: string; called: string };
const CASES: Record<string, Case> = {
	'it-first-en': { native: 'en', learning: 'it', unit: 'first-words', called: 'Sam' },
	'it-first-pl': { native: 'pl', learning: 'it', unit: 'first-words', called: 'Marek' },
	'it-about-pl': { native: 'pl', learning: 'it', unit: 'about-me', called: 'Ola' },
	'pl-first-en': { native: 'en', learning: 'pl', unit: 'first-words', called: 'Sam' },
	'pl-about-en': { native: 'en', learning: 'pl', unit: 'about-me', called: 'Emma' },
	'es-cafe-pl': { native: 'pl', learning: 'es', unit: 'at-the-cafe', called: 'Marek' }
};

const FOLDER = join(tmpdir(), 'tonguetied-learn');
type Kept = { parts: GuidePart[]; questions: Exercise[]; toFirst: number; toAll: number };
const fileOf = (name: string, one: string) => join(FOLDER, `${name}-${one}.json`);
const read = (name: string, one: string): Kept => JSON.parse(readFileSync(fileOf(name, one), 'utf8'));

const enter = async (one: string) => {
	const { native, learning, level = 'A1', unit, called } = CASES[one]!;
	const nobody = { style: 'warm' as const, topic: '', turns: 0, acts: '', expect: [] };
	const learner = await enroll({ ...nobody, name: one, native, learning, level }, `eval-${one}`);
	await db.update(users).set({ name: called }).where(eq(users.id, learner.userId));
	const found = findUnit(unit)!;
	await chooseUnit(learner.courseId, found);
	return { learner: (await currentLearner(learner.userId))!, unit: found };
};

async function write(name: string, one: string) {
	const { learner, unit } = await enter(one);
	const start = Date.now();
	const guide = await askForGuide(learner, unit);
	if (!guide) throw new Error('No guide');
	const key = guideJob(guide.id);
	let toFirst = 0;
	const watch = setInterval(() => {
		if (!toFirst && (jobProgress(key) as GuideSoFar | null)?.written) toFirst = Date.now() - start;
	}, 200);
	await jobFinished(key);
	clearInterval(watch);
	const failure = lastFailure(key);
	if (failure) throw new Error(failure);
	const { parts } = (await findGuide(learner.courseId, unit.id))!;
	const kept: Kept = { parts, questions: await questionsIn(guide), toFirst, toAll: Date.now() - start };
	writeFileSync(fileOf(name, one), JSON.stringify(kept));
	return kept;
}

function describe({ parts, questions }: Kept) {
	return parts
		.map((part, index) => {
			const shown =
				part.is === 'phrases'
					? part.phrases.map(({ text, means, when }) => `  ${text} = ${means}  [${when}]`)
					: part.is === 'rule'
						? [
								`  RULE ${part.rule.title}: ${part.rule.text}`,
								...part.rule.table.map((row) => `  | ${row.join(' | ')}`),
								...part.rule.examples.map(({ text, means }) => `  > ${text} = ${means}`),
								part.rule.trap && `  WATCH OUT: ${part.rule.trap}`
							]
						: [`  TALK. ${part.where}`, ...part.lines.map(({ who, text, means }) => `  ${who}: ${text} = ${means}`)];
			const asked = questions
				.filter(({ stage }) => stage === index)
				.map((one) => `  ? ${describeExercise(one).replaceAll('\n', '\n    ')}`);
			return [`${index + 1}. SHOWN`, ...shown.filter(Boolean), '   THEN ASKED', ...asked].join('\n');
		})
		.join('\n');
}

const CRITERIA = `1. It teaches first: whoever has read what stands above a question once can answer it, even with not a word of the language before.
2. Every phrase, example and line is what a native speaker really says in that very situation today, correct in every ending, never a sentence built only to be simple.
3. The phrases are the most useful ones for the topic, the easiest first, cover its goals, and tell right to whom one says them.
4. In every question exactly one answer fits. The situations are ordinary and clear, and do not name the answer.
5. The rule is true, in plain words, short, and the one that these phrases need. The trap is one that these speakers really fall into.
6. The talk at the end is one that two people would really have from the first line to the last, and uses what was shown.
7. Translations and explanations are natural and correct in the learner's own language.
8. Somebody who starts from nothing would feel that it is easy to follow and that they can really do something now.`;

const VERDICT = {
	type: 'object',
	properties: {
		pairs: {
			type: 'array',
			items: {
				type: 'object',
				properties: {
					name: { type: 'string' },
					faultsOfA: { type: 'string' },
					faultsOfB: { type: 'string' },
					scoreOfA: { type: 'integer' },
					scoreOfB: { type: 'integer' },
					better: { type: 'string', enum: ['A', 'B', 'neither'] }
				},
				required: ['name', 'faultsOfA', 'faultsOfB', 'scoreOfA', 'scoreOfB', 'better']
			}
		}
	},
	required: ['pairs']
};
type Verdict = Record<'name' | 'faultsOfA' | 'faultsOfB' | 'better', string> & { scoreOfA: number; scoreOfB: number };

async function judge([before = '', after = '']: string[], cases: string[]) {
	const swapped = new Set(cases.filter(() => Math.random() < 0.5));
	const pairs = cases.map((one) => {
		const [a, b] = swapped.has(one) ? [after, before] : [before, after];
		const { native, learning, unit } = CASES[one]!;
		return `# ${one}: speaks ${native}, begins with ${learning}. Topic: ${findUnit(unit)?.title}, ${findUnit(unit)?.can.join('; ')}\n\n## A\n${describe(read(a, one))}\n\n## B\n${describe(read(b, one))}`;
	});
	const { data } = await askClaude({
		user: 'judge',
		task: 'eval',
		model: process.env.JUDGE || 'sonnet',
		effort: 'medium',
		system: `You are a strict teacher and native speaker of the languages in question. You compare two versions, A and B, of the first guided lesson of a topic, for each learner on their own. Which is which says nothing about them.\n\n${CRITERIA}\n\nFor each learner: the real faults of A and of B, each with the words it is about and the number of the criterion, or "none"; a score from 0 to 100 for each, where 100 is a lesson you would give to your own pupil without a change; and which is better, or neither. An invented fault is worse than one you miss.`,
		prompt: pairs.join('\n\n\n'),
		schema: VERDICT
	});
	const sums = { before: 0, after: 0, wonBefore: 0, wonAfter: 0 };
	for (const { name, faultsOfA, faultsOfB, scoreOfA, scoreOfB, better } of (data as { pairs: Verdict[] }).pairs) {
		const isSwapped = swapped.has(cases.find((one) => name.includes(one)) ?? '');
		const [old, latest] = isSwapped ? [scoreOfB, scoreOfA] : [scoreOfA, scoreOfB];
		sums.before += old;
		sums.after += latest;
		if (better !== 'neither') sums[(better === 'A') === isSwapped ? 'wonAfter' : 'wonBefore']++;
		console.log(`\n${name}: ${before} ${old}, ${after} ${latest}, better: ${better === 'neither' ? better : (better === 'A') === isSwapped ? after : before}`);
		console.log(`  ${before}: ${isSwapped ? faultsOfB : faultsOfA}\n  ${after}: ${isSwapped ? faultsOfA : faultsOfB}`);
	}
	const mean = (sum: number) => Math.round(sum / cases.length);
	console.log(`\n${before}: ${mean(sums.before)}, won ${sums.wonBefore}. ${after}: ${mean(sums.after)}, won ${sums.wonAfter}.`);
}

/** Somebody who has just taken the lesson, and knows nothing else. */
async function talk(name: string, one: string, turns: number) {
	const { learner, unit } = await enter(one);
	const { parts, questions } = read(name, one);
	const guide = (await addGuide(learner.courseId, unit.id, 'choose'))!;
	await emptyGuide(guide);
	await addParts(guide, parts.map((part, index) => ({ part, exercises: questions.filter(({ stage }) => stage === index) })));
	await db.update(guides).set({ seen: parts.length, finishedAt: new Date() }).where(eq(guides.id, guide.id));
	startOpening(learner.courseId);
	await jobFinished(openingJob(learner.courseId));
	const lesson = await beginLesson(learner, unit);
	await jobFinished(lessonJob(lesson));
	for (let turn = 0; turn < turns; turn++) {
		const said = (await listMessages(lesson)).map(({ author, text }) => `${author}: ${text}`).join('\n\n');
		const { text } = await askClaude({
			user: 'pupil',
			task: 'eval',
			model: 'haiku',
			effort: 'low',
			system: `You play somebody in a chat with their teacher of ${learner.learning.name}. Your language is ${learner.native.name}. You have just begun: of ${learner.learning.name} you know nothing but the phrases below, and you remember about two out of three of them. ${turn === 2 ? 'Right now you do not know what to say and ask for help in your own language.' : turn === 3 ? 'Right now you want to know why something is said the way it is.' : 'You make a small mistake now and then.'} Write only your next message, one short line, as people type on a phone.\n\n${describe({ parts, questions: [] } as unknown as Kept)}`,
			prompt: said
		});
		await sendMessage(lesson, text.trim());
		await jobFinished(lessonJob(lesson));
	}
	for (const { author, text, corrections } of await listMessages(lesson))
		console.log(`\n${author.toUpperCase()}: ${text}${corrections.map(({ wrong, right, why }) => `\n   [${wrong} → ${right}: ${why}]`).join('')}`);
}

const [command = '', name = '', ...rest] = process.argv.slice(2);
mkdirSync(FOLDER, { recursive: true });
await migrate();
trackUsage(({ user, task, model }, { input, cacheWrites, cacheReads, output }) => {
	console.error(`   ${task} ${user} ${model}: ${input + cacheWrites + cacheReads} in, ${output} out`);
});
const cases = rest.filter((one) => one in CASES);
const chosen = cases.length ? cases : Object.keys(CASES);
if (command === 'write') {
	await Promise.all(
		chosen.map((one) =>
			write(name, one).then(
				(kept) =>
					console.log(
						`\n===== ${one}: first part after ${(kept.toFirst / 1000).toFixed(0)} s, all after ${(kept.toAll / 1000).toFixed(0)} s, ${kept.questions.length} questions\n${describe(kept)}`
					),
				(error) => console.error(`${one}: ${error}`)
			)
		)
	);
} else if (command === 'show') for (const one of chosen) console.log(`\n===== ${one}\n${describe(read(name, one))}`);
else if (command === 'judge') await judge(name.split(','), chosen);
else if (command === 'talk') await talk(name, chosen[0]!, Number(rest.at(-1)) || 6);
else console.error('write, show, judge or talk');
await closeDb();
