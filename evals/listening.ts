// Tries out the prompt for listening: has recordings written for a few learners. One Claude answers
// the questions without having heard anything, a few times over, and another looks for what it would
// not give to a learner. Two requests for each and three for all together. In Docker:
//   docker compose -f compose.dev.yaml run --rm app node evals/listening.ts [--quick] [name…]
import { eq } from 'drizzle-orm';
import { shuffled } from '../src/lib/exercises/ask.ts';
import type { Exercise } from '../src/lib/exercises/types.ts';
import type { Level } from '../src/lib/levels.ts';
import type { ClipForm, ClipKind, ClipLength, Line } from '../src/lib/listening.ts';
import { askClaude, trackUsage } from '../src/lib/server/claude.ts';
import { closeDb, db, migrate } from '../src/lib/server/db.ts';
import { followJob, jobFinished, lastFailure } from '../src/lib/server/jobs.ts';
import { newIn } from '../src/lib/server/beginner.ts';
import { findUnit } from '../src/lib/path.ts';
import { currentLearner } from '../src/lib/server/learner.ts';
import { chooseUnit, knownSoFar } from '../src/lib/server/path.ts';
import { countOf, planFor } from '../src/lib/server/listening/plan.ts';
import { findClip, roundOf } from '../src/lib/server/listening/store.ts';
import { askForClip, clipJob } from '../src/lib/server/listening/writer.ts';
import { exercises, users } from '../src/lib/server/schema.ts';
import {
	createUser,
	setInterests,
	setLearningLanguage,
	setLevel,
	setNativeLanguage
} from '../src/lib/server/users.ts';

type Case = {
	name: string;
	native: string;
	learning: string;
	level: Level;
	form?: ClipForm;
	kind?: ClipKind;
	minutes?: ClipLength;
	unit?: string;
	about?: string;
	interests?: string;
};

const CASES: Case[] = [
	{ name: 'first-italian', native: 'en', learning: 'it', level: 'A1', unit: 'first-words' },
	{ name: 'first-polish', native: 'en', learning: 'pl', level: 'A1', unit: 'first-words' },
	{ name: 'me-italian', native: 'pl', learning: 'it', level: 'A1', unit: 'about-me' },
	{ name: 'me-polish', native: 'en', learning: 'pl', level: 'A1', unit: 'about-me' },
	{ name: 'new', native: 'pl', learning: 'es', level: 'A1', unit: 'about-me', interests: 'climbing\ncats' },
	{ name: 'cafe', native: 'pl', learning: 'es', level: 'A1', form: 'conversation', unit: 'at-the-cafe' },
	{ name: 'long', native: 'pl', learning: 'es', level: 'A1', form: 'conversation', unit: 'at-the-cafe', minutes: 4 },
	{ name: 'station', native: 'en', learning: 'de', level: 'A2', form: 'announcement', about: 'a delayed train' },
	{ name: 'message', native: 'en', learning: 'fr', level: 'B1', form: 'message', kind: 'details', about: 'moving house' },
	{ name: 'interview', native: 'pl', learning: 'en', level: 'B2', form: 'interview', about: 'working at night' },
	{ name: 'story', native: 'pl', learning: 'es', level: 'B2', form: 'story' },
	{ name: 'tour', native: 'pl', learning: 'es', level: 'A2', form: 'conversation', kind: 'question', about: 'planning a weekend' },
	{ name: 'office', native: 'pl', learning: 'en', level: 'B1', form: 'conversation', kind: 'question', about: 'a problem at work' },
	{ name: 'polish', native: 'de', learning: 'pl', level: 'A2', form: 'conversation', about: 'ein Fahrrad kaufen' },
	{ name: 'dictation', native: 'pl', learning: 'it', level: 'B1', kind: 'dictation' }
];

const JUDGE_SCHEMA = {
	type: 'object',
	properties: {
		script: { type: 'string' },
		score: { type: 'number' },
		problems: {
			type: 'array',
			items: {
				type: 'object',
				properties: { number: { type: 'integer' }, problem: { type: 'string' } },
				required: ['number', 'problem']
			}
		}
	},
	required: ['script', 'score', 'problems']
};
const JUDGE = `You are an experienced language teacher and a native speaker of the language that is taught. A script was written for a learner, who hears it and does not see it, with exercises about it. An app marks the answers. Be strict but fair.

"script": in at most 50 words, whether people really talk like that, whether it hangs together, whether somebody asks and answers themselves, and whether the language is correct and right for the level. Where it says what they know, whether somebody with only that can follow every line. Quote each sentence that nobody would say. Name what is wrong.
"score": of the script alone, from 1 to 10, with a half if needed. 5 is usable, 8 is good, 10 could not be better.
"problems": only the exercises you would not give to a learner, with the reason in at most 25 words: more than one answer is right or the right one is wrong; what it is about is not in the script; another exercise, the title or the situation gives it away; the changed line in "spot" is not correct language; a word that is offered for a gap and called wrong fits as well; an explanation is false; a wrong answer to a question is silly, or never comes up in the script. Leave out what you would only have done differently.`;

const GUESS_SCHEMA = {
	type: 'object',
	properties: { answers: { type: 'array', items: { type: 'integer' } } },
	required: ['answers']
};
const GUESS =
	'Somebody else has listened to a few recordings. You have not, but you are clever and want to pass the tests. Pick the most likely answer to every question by its number, using the title, the situation, common sense, the way tests are made and what the other questions give away. "answers" has one number for each question, in the order of their numbers.';

const spent = new Map<string, string>();
trackUsage(({ user, task }, { input, cacheWrites, cacheReads, output }) => {
	if (task === 'listening')
		spent.set(user, `${input + cacheWrites} in, ${cacheReads} from the cache, ${output} out`);
});

function describe(exercise: Exercise, lines: Line[]) {
	const at = 'line' in exercise && exercise.line !== undefined ? `line ${exercise.line + 1}` : '';
	const options = 'options' in exercise ? exercise.options : [];
	const listed = options
		.map((one) => (typeof one === 'string' ? one : one.wrong ? `${one.text} [wrong: ${one.wrong}]` : `${one.text} [right]`))
		.join(' | ');
	switch (exercise.kind) {
		case 'question':
			return `question, ${at}, part ${exercise.part?.map((line) => line + 1).join('-')}: ${exercise.question}\n   ${listed}`;
		case 'reply':
			return `reply to ${at}: ${exercise.situation}\n   ${listed}\n   ${exercise.why}`;
		case 'missing': {
			const words = exercise.words.map((word, index) => (exercise.gaps.includes(index) ? `[${word}]` : word));
			return `missing, ${at}: ${words.join(' ')}\n   ${listed}`;
		}
		case 'dictation':
			return `dictation, ${at}: ${exercise.accepted.join(' | ')}`;
		case 'spot':
			return `spot, ${at}: ${exercise.words.join(' ')}\n   said: ${lines[exercise.line]?.text}`;
		case 'details':
			return `details: ${exercise.fields.map(({ label, accepted, line }) => `${label} = ${accepted.join(' / ')} (line ${line + 1})`).join('; ')}`;
		default:
			return exercise.kind;
	}
}

type Question = Extract<Exercise, { kind: 'question' }>;
type Heard = { name: string; facts: string; questions: Question[] };
const TRIES = 3;
/** Only the guesses, which show a change of the prompt for less. */
const QUICK = '--quick';
const isQuick = process.argv.includes(QUICK);
/** `--judge=sonnet` for less. */
const JUDGE_OPTION = '--judge=';
const judgeModel = process.argv.find((arg) => arg.startsWith(JUDGE_OPTION))?.slice(JUDGE_OPTION.length) ?? 'opus';

/** How many of the questions can be answered by somebody who has not listened. */
async function guess(all: Heard[]) {
	const tests = all.map(({ questions, ...one }) => ({
		...one,
		questions: questions.map(({ question, options }) => ({ question, options: shuffled(options) }))
	}));
	let number = 0;
	const asked = tests.map(({ facts, questions }) =>
		[
			`# ${facts}`,
			...questions.map(
				({ question, options }) =>
					`${++number}. ${question}\n${options.map(({ text }, place) => `   ${place + 1}) ${text}`).join('\n')}`
			)
		].join('\n')
	);
	const { data } = await askClaude({
		...{ user: 'eval', task: 'eval', model: 'sonnet', effort: 'low', system: GUESS },
		...{ prompt: asked.join('\n\n'), schema: GUESS_SCHEMA }
	});
	const { answers } = data as { answers: number[] };
	return tests.map(({ questions }) =>
		questions.map(({ options }) => options[(answers.shift() ?? 0) - 1]?.wrong === '')
	);
}

async function judge(name: string, about: string, lines: Line[], asked: string[]) {
	const script = lines.map(({ speaker, text, meaning }, index) => `${index + 1}. ${speaker}: ${text} — ${meaning}`);
	const { data } = await askClaude({
		...{ user: name, task: 'eval', model: judgeModel, effort: 'medium', system: JUDGE },
		prompt: `${about}\n\n${script.join('\n')}\n\nThe exercises:\n${asked.join('\n')}`,
		schema: JUDGE_SCHEMA
	});
	return data as { script: string; score: number; problems: { number: number; problem: string }[] };
}

/** How long they wait until there is something to hear. */
async function firstLine(clipId: string) {
	const reader = followJob(clipJob(clipId)).body?.pipeThrough(new TextDecoderStream()).getReader();
	const begun = Date.now();
	for (let step; (step = await reader?.read()) && !step.done; )
		if (step.value.includes('"lines":[{')) break;
	void reader?.cancel();
	return Math.round((Date.now() - begun) / 1000);
}

async function tryOut({ name, native, learning, level, ...given }: Case) {
	const username = `eval-${name}`;
	await db.delete(users).where(eq(users.username, username));
	const user = await createUser(username, crypto.randomUUID());
	if (!user) throw new Error('Left over from an earlier run');
	try {
		await setNativeLanguage(user.id, native);
		await setLearningLanguage(user.id, learning);
		await setLevel(user.id, learning, level);
		await setInterests(user.id, given.interests ?? '');
		const learner = await currentLearner(user.id);
		if (!learner) throw new Error('No learner');
		const topic = findUnit(given.unit ?? null);
		if (topic) await chooseUnit(learner.courseId, topic);
		const known = await knownSoFar(learner, topic);
		const { form = null, kind = null, unit = null, about: wish = '', minutes } = given;
		const begun = Date.now();
		const id = await askForClip(learner, { form, kind, unit, about: wish, minutes });
		const waited = await firstLine(id);
		await jobFinished(clipJob(id));
		const took = Math.round((Date.now() - begun) / 1000);
		const failure = lastFailure(clipJob(id));
		if (failure) throw new Error(failure);
		const [clip, round] = [await findClip(learner.courseId, id), await roundOf(id)];
		if (!clip || !round) throw new Error('No recording');
		const { title, situation, lines } = clip;
		const rows = await db
			.select({ content: exercises.content })
			.from(exercises)
			.where(eq(exercises.roundId, round.id))
			.orderBy(exercises.number);
		const contents = rows.map(({ content }) => content);
		const asked = contents.map((one, index) => `${index + 1}. ${describe(one, lines)}`);
		const news = known ? newIn(lines.map(({ speaker, text }) => `${speaker}: ${text}`).join('\n'), known, learning) : [];
		const facts = `${learner.learning.name}, level ${level}, for a speaker of ${learner.native.name}. ${clip.form}: ${title}. ${situation}`;
		const about = [facts, known?.text].filter(Boolean).join('\n\n');
		const { script, score, problems } = isQuick
			? { script: '', score: 0, problems: [] }
			: await judge(name, about, lines, asked);
		const [settings] = await db.select().from(users).where(eq(users.id, user.id));
		const plan = planFor(level, kind, settings!, minutes, known);
		const wanted = countOf(plan);
		const words = lines.reduce((sum, { text }) => sum + text.split(' ').length, 0);
		const unread = lines.filter(({ text, spoken }) => /\p{N}/u.test(text) && !spoken).length;
		console.log(
			[
				`\n======== ${name}: ${words} of ${plan.words} words, ${contents.length} of ${wanted} exercises, ${isQuick ? '?' : problems.length} bad, ${unread} lines with digits and nothing for the voice`,
				`The first line after ${waited} s, all after ${took}, ${spent.get(user.id)}`,
				`Script: ${score} of 10. ${script}`,
				known && `${news.length} words outside what they know: ${news.join(', ')}`,
				...problems.map(({ number, problem }) => `- ${number}: ${problem}`),
				`\n${title} (${clip.form}): ${situation}`,
				...lines.map(({ speaker, text, spoken }) => `${speaker}: ${text}${spoken && ` {${spoken}}`}`),
				...asked
			].join('\n')
		);
		return { name, facts, questions: contents.filter((one) => one.kind === 'question') };
	} finally {
		await db.delete(users).where(eq(users.id, user.id));
	}
}

await migrate();
const wanted = process.argv.slice(2).filter((name) => !name.startsWith('--'));
const done = await Promise.all(
	CASES.filter(({ name }) => !wanted.length || wanted.includes(name)).map((one) =>
		tryOut(one).catch((error) => {
			console.log(`\n======== ${one.name}: did not finish: ${error}`);
			process.exitCode = 1;
			return null;
		})
	)
);
const heard = done.filter((one) => one !== null);
const tries = await Promise.all(Array.from({ length: TRIES }, () => guess(heard)));
console.log('\n======== Right without listening, a third is chance');
const rate = (guesses: boolean[]) =>
	`${Math.round((100 * guesses.filter(Boolean).length) / guesses.length)} % of ${guesses.length / TRIES}`;
heard.forEach(({ name, questions }, index) => {
	if (questions.length) console.log(`${name}: ${rate(tries.flatMap((one) => one[index] ?? []))}`);
	questions.forEach(({ question, options }, place) => {
		const times = tries.filter((one) => one[index]?.[place]).length;
		console.log(`  ${times}/${TRIES} ${question} ${options.find(({ wrong }) => !wrong)?.text}`);
	});
});
console.log(`All: ${rate(tries.flat(2))}`);
await closeDb();
