// Tries out the prompt for exercises: has rounds written for a few learners, and another Claude looks
// for exercises it would not give to a learner. Two requests for each round. In Docker:
//   docker compose -f compose.dev.yaml run --rm app node evals/practice.ts [name…]
// MODEL=haiku tries another model.
import { eq } from 'drizzle-orm';
import { askClaude, trackUsage } from '../src/lib/server/claude.ts';
import { closeDb, db, migrate } from '../src/lib/server/db.ts';
import { jobFinished, lastFailure } from '../src/lib/server/jobs.ts';
import { currentLearner } from '../src/lib/server/learner.ts';
import { findUnit } from '../src/lib/path.ts';
import { chooseUnit } from '../src/lib/server/path.ts';
import { describeExercise } from '../src/lib/server/practice/prompts.ts';
import { YOUR_MISTAKES, YOUR_WORDS } from '../src/lib/begun.ts';
import { findRound, roundJob } from '../src/lib/server/practice/rounds.ts';
import { newRound, startRound } from '../src/lib/server/practice/writer.ts';
import { cards, exercises, mistakes, users, words } from '../src/lib/server/schema.ts';
import {
	createUser,
	setInterests,
	setLearningLanguage,
	setLevel,
	setModels,
	setNativeLanguage,
	setPracticeSettings
} from '../src/lib/server/users.ts';
import type { AnswerMode, ExerciseKind } from '../src/lib/exercises/types.ts';
import type { Level } from '../src/lib/levels.ts';

type Case = {
	name: string;
	native: string;
	learning: string;
	level: Level;
	mode: AnswerMode;
	unit?: string;
	kind?: ExerciseKind;
	about?: string;
	interests?: string;
	mistakes?: { wrong: string; right: string; why: string }[];
	/** Terms and meanings. */
	words?: [string, string][];
};

const CASES: Case[] = [
	{ name: 'new', native: 'pl', learning: 'es', level: 'A1', mode: 'choose' },
	{ name: 'cafe', native: 'pl', learning: 'es', level: 'A1', mode: 'type', unit: 'at-the-cafe', interests: 'climbing\ncats' },
	{ name: 'german', native: 'en', learning: 'de', level: 'A2', mode: 'choose', interests: 'cooking' },
	{ name: 'french', native: 'en', learning: 'fr', level: 'B1', mode: 'type', interests: 'cinema\ncycling' },
	{ name: 'english', native: 'pl', learning: 'en', level: 'B2', mode: 'type' },
	{ name: 'polish', native: 'en', learning: 'pl', level: 'A2', mode: 'type', interests: 'hiking' },
	{ name: 'topic', native: 'en', learning: 'it', level: 'A2', mode: 'type', about: 'passato prossimo: essere or avere' },
	{
		...{ name: 'mistakes', native: 'pl', learning: 'es', level: 'B1', mode: 'type', about: YOUR_MISTAKES },
		mistakes: [
			{ wrong: 'Soy cansado hoy', right: 'Estoy cansado hoy', why: 'How somebody feels takes estar.' },
			{ wrong: 'He ido al cine ayer', right: 'Fui al cine ayer', why: 'With "ayer" Spanish takes the pretérito indefinido.' },
			{ wrong: 'Me gusta los gatos', right: 'Me gustan los gatos', why: 'The verb agrees with what is liked.' }
		]
	},
	{
		...{ name: 'words', native: 'pl', learning: 'es', level: 'A2', mode: 'choose', about: YOUR_WORDS },
		words: [['la cuerda', 'lina'], ['cansado', 'zmęczony'], ['echar de menos', 'tęsknić za']]
	},
	{ name: 'guess', native: 'pl', learning: 'es', level: 'A2', mode: 'choose', kind: 'guess' },
	{ name: 'fix', native: 'pl', learning: 'de', level: 'B1', mode: 'type', kind: 'fix' },
	{ name: 'reply', native: 'pl', learning: 'fr', level: 'A1', mode: 'choose', kind: 'reply', unit: 'at-the-cafe' }
];

const JUDGE_SCHEMA = {
	type: 'object',
	properties: {
		verdicts: {
			type: 'array',
			items: {
				type: 'object',
				properties: {
					number: { type: 'integer' },
					problem: { type: 'string' },
					pass: { type: 'boolean' }
				},
				required: ['number', 'problem', 'pass']
			}
		}
	},
	required: ['verdicts']
};

const JUDGE = `You are an experienced language teacher and a native speaker of the language that is taught. Another teacher has written exercises for an app, which marks an answer wrong unless it is listed as right. Capitals, punctuation and contractions do not matter to it. Look at each exercise by itself. It fails if

- another answer that the listed ones would be marked wrong although it is correct and does what is asked. Name it. Something that is only thinkable does not count.
- an answer listed as right is wrong or not natural, or one that is called wrong is right;
- there is no way to know what is asked for, or the answer is in the exercise itself;
- the language is unnatural, or much too hard or too easy for the level;
- the explanation is false, or is of no use to somebody who got it wrong;
- the translation or the instruction is wrong.

Otherwise it passes, even if you would have written it differently. "problem" is at most 25 words, and empty if it passes.`;

const spent = new Map<string, string>();
trackUsage(({ user, task }, { input, cacheWrites, cacheReads, output }) => {
	if (task === 'practice')
		spent.set(user, `${input + cacheWrites} in, ${cacheReads} from the cache, ${output} out`);
});

/** Waits until Claude has written one. Those of the app itself are there from the beginning. */
async function firstExercise(roundId: string, own: number) {
	while ((await db.$count(exercises, eq(exercises.roundId, roundId))) <= own)
		await new Promise((resolve) => setTimeout(resolve, 500));
}

async function tryOut({ name, native, learning, level, mode, ...given }: Case) {
	const username = `eval-${name}`;
	await db.delete(users).where(eq(users.username, username));
	const user = await createUser(username, crypto.randomUUID());
	if (!user) throw new Error('Left over from an earlier run');
	try {
		await setNativeLanguage(user.id, native);
		await setLearningLanguage(user.id, learning);
		await setLevel(user.id, learning, level);
		await setInterests(user.id, given.interests ?? '');
		await setPracticeSettings(user.id, { answerMode: mode });
		if (process.env.MODEL) await setModels(user.id, 'opus', process.env.MODEL);
		const learner = await currentLearner(user.id);
		if (!learner) throw new Error('No learner');
		const { courseId } = learner;
		const unit = findUnit(given.unit ?? null);
		if (unit) await chooseUnit(courseId, unit);
		for (const mistake of given.mistakes ?? []) await db.insert(mistakes).values({ courseId, ...mistake });
		for (const [term, meaning] of given.words ?? []) {
			const [word] = await db.insert(words).values({ courseId, term, key: term, meaning }).returning();
			await db.insert(cards).values({ wordId: word!.id, direction: 'recognise' });
		}
		const id = await newRound(learner, { about: given.about ?? '', kind: given.kind ?? null, mode });
		const round = await findRound(courseId, id);
		if (!round) throw new Error('No round');
		const own = await db.$count(exercises, eq(exercises.roundId, id));
		const begun = Date.now();
		let first = 0;
		startRound(round);
		void firstExercise(id, own).then(() => (first = Math.round((Date.now() - begun) / 1000)));
		await jobFinished(roundJob(id));
		const took = Math.round((Date.now() - begun) / 1000);
		const failure = lastFailure(roundJob(id));
		if (failure) throw new Error(failure);
		const rows = await db
			.select({ content: exercises.content })
			.from(exercises)
			.where(eq(exercises.roundId, id))
			.orderBy(exercises.number);
		const written = rows.map(({ content }, index) => {
			const { target, why, kind } = content;
			const options = 'options' in content && kind !== 'reply' ? `Options: ${content.options.join(' | ')}` : '';
			return [`${index + 1}. ${kind}, for ${JSON.stringify(target)}`, describeExercise(content), options, `Explanation: ${why}`]
				.filter(Boolean)
				.join('\n');
		});
		const { data } = await askClaude({
			user: name,
			task: 'eval',
			model: 'opus',
			effort: 'medium',
			system: JUDGE,
			prompt: `${learner.learning.name}, level ${level}. The learner speaks ${learner.native.name}. ${
				mode === 'type' ? 'The answers are typed, but for replies and words to be put in order.' : 'The answers are picked.'
			}\n\n${written.join('\n\n')}`,
			schema: JUDGE_SCHEMA
		});
		const { verdicts } = data as { verdicts: { number: number; problem: string; pass: boolean }[] };
		const failed = verdicts.filter(({ pass }) => !pass);
		console.log(
			[
				`\n======== ${name}: ${rows.length - failed.length}/${rows.length} (${own} by the app), the first after ${first} s and all after ${took}, ${spent.get(user.id)}`,
				...failed.map(({ number, problem }) => `- ${number}: ${problem}`),
				'',
				written.join('\n\n')
			].join('\n')
		);
	} finally {
		await db.delete(users).where(eq(users.id, user.id));
	}
}

await migrate();
const wanted = process.argv.slice(2);
await Promise.all(
	CASES.filter(({ name }) => !wanted.length || wanted.includes(name)).map((one) =>
		tryOut(one).catch((error) => {
			console.log(`\n======== ${one.name}: did not finish: ${error}`);
			process.exitCode = 1;
		})
	)
);
await closeDb();
