// Tries out the prompts: simulated learners take real lessons and another Claude judges them.
// It needs a signed-in Claude Code and a database, and uses about 17 requests a lesson. In Docker:
//   docker compose -f compose.dev.yaml run --rm app claude auth login   (once)
//   docker compose -f compose.dev.yaml run --rm app npm run eval [persona… | tuning | check]
// With EVAL_OUT=folder the lessons are also kept there, for compare.ts.
import { mkdirSync, writeFileSync } from 'node:fs';
import { eq } from 'drizzle-orm';
import { findUnit } from '../src/lib/path.ts';
import { askClaude, trackUsage, type ClaudeUsage } from '../src/lib/server/claude.ts';
import { closeDb, db, migrate } from '../src/lib/server/db.ts';
import { jobFinished, lastFailure } from '../src/lib/server/jobs.ts';
import { currentLearner, describeLearner, saveSkills } from '../src/lib/server/learner.ts';
import { chooseUnit, describeUnit, getPath, recordEvidence, setFollowPath } from '../src/lib/server/path.ts';
import { canDos, mistakes, users } from '../src/lib/server/schema.ts';
import {
	createLesson,
	getLesson,
	getOpening,
	listMessages
} from '../src/lib/server/teacher/lessons.ts';
import {
	ensureOpening,
	lessonJob,
	openingJob,
	sendMessage,
	startReview
} from '../src/lib/server/teacher/teacher.ts';
import {
	createUser,
	renameUser,
	setInterests,
	setLearningLanguage,
	setLevel,
	setNativeLanguage,
	setTeacherStyle
} from '../src/lib/server/users.ts';
import { CRITERIA } from './criteria.ts';
import { PERSONAS, type Persona } from './personas.ts';

const JUDGE_SCHEMA = {
	type: 'object',
	properties: {
		verdicts: {
			type: 'array',
			items: {
				type: 'object',
				properties: {
					criterion: { type: 'integer' },
					pass: { type: 'boolean' },
					evidence: { type: 'string' }
				},
				required: ['criterion', 'pass', 'evidence']
			}
		}
	},
	required: ['verdicts']
};

type Cost = ClaudeUsage & { task: string; model: string };
/** By user. What the simulated learners and the judge need is left out. */
const costs = new Map<string, Cost[]>();
trackUsage(({ user, task, model }, usage) => {
	if (task !== 'eval') costs.set(user, [...(costs.get(user) ?? []), { task, model, ...usage }]);
});

/**
 * What it costs compared with a token that Opus reads for the first time, by the price list: what is
 * kept in the cache for an hour costs twice as much to write, and Sonnet half of everything.
 */
const weigh = ({ model, input, cacheWrites, cacheReads, output }: Cost) =>
	Math.round((input + 2 * cacheWrites + 0.05 * cacheReads + 5 * output) * (model === 'sonnet' ? 0.5 : 1));

function costTable(rows: Cost[]) {
	const line = (cells: (string | number)[]) =>
		cells.map((cell, index) => (index ? String(cell).padStart(8) : String(cell).padEnd(9))).join('');
	const sum = (key: keyof ClaudeUsage) => rows.reduce((total, row) => total + row[key], 0);
	const total = (['input', 'cacheWrites', 'cacheReads', 'output'] as const).map(sum);
	return [
		line(['', 'input', 'written', 'read', 'output', 'weighed']),
		...rows.map((row) =>
			line([row.task, row.input, row.cacheWrites, row.cacheReads, row.output, weigh(row)])
		),
		line(['all', ...total, rows.reduce((all, row) => all + weigh(row), 0)])
	].join('\n');
}

const HOUR = 60 * 60_000;

async function enroll(persona: Persona) {
	const user = await createUser(`eval-${persona.name}`, crypto.randomUUID());
	if (!user) throw new Error('Left over from an earlier run');
	await setNativeLanguage(user.id, persona.native);
	await setLearningLanguage(user.id, persona.learning);
	await setLevel(user.id, persona.learning, persona.level);
	await setTeacherStyle(user.id, persona.style);
	await setInterests(user.id, persona.interests ?? '');
	await renameUser(user.id, 'Robin');
	if (persona.followPath === false) await setFollowPath(user.id, false);
	const learner = await currentLearner(user.id);
	if (!learner) throw new Error('No learner');
	await saveSkills(learner.courseId, persona.skills ?? []);
	for (const mistake of persona.mistakes ?? [])
		await db.insert(mistakes).values({ courseId: learner.courseId, ...mistake });
	const { unit: unitId } = persona;
	if (unitId) {
		await chooseUnit(learner.courseId, unitId);
		for (const hours of [50, 25])
			await recordEvidence(
				learner.courseId,
				(persona.shown ?? []).map((can) => ({ unit: unitId, can, how: 'produced', right: true })),
				Date.now() - hours * HOUR
			);
	}
	return learner;
}

async function takeLesson(persona: Persona) {
	const learner = await enroll(persona);
	const before = await describeLearner(learner);

	const finished = async (key: string) => {
		await jobFinished(key);
		const failure = lastFailure(key);
		if (failure) throw new Error(failure);
	};
	await ensureOpening(learner);
	await finished(openingJob(learner.courseId));
	const greeting = (await getOpening(learner.courseId))?.greeting;
	const { unit, progress } = await getPath(learner);
	const goal = learner.followPath ? unit : null;
	const { id } = await createLesson(learner.courseId, goal?.id);
	const evidence = async () =>
		(await db.select().from(canDos).where(eq(canDos.courseId, learner.courseId))).map(
			({ unit, can, occasions }) => ({ text: findUnit(unit)?.can[can], occasions })
		);
	const evidenceBefore = await evidence();
	const transcript = async () =>
		(await listMessages(id))
			.map(({ author, text, corrections }) =>
				[`${author.toUpperCase()}: ${text}`, ...corrections.map((c) => `  CORRECTION: ${JSON.stringify(c)}`)].join('\n')
			)
			.join('\n\n');

	await sendMessage(id, persona.topic);
	await finished(lessonJob(id));
	for (let turn = 1; turn <= persona.turns; turn++) {
		const { text } = await askClaude({
			user: persona.name,
			task: 'eval',
			model: 'sonnet',
			effort: 'low',
			system: `You play a language learner in a written lesson, to test the teacher. Native language: ${learner.native.name}. Learning: ${learner.learning.name}, level ${learner.level}. ${persona.acts}\n\nWrite only your next message, as this person would type it: short, no notes, no quotes, no labels. Never point out your own mistakes.`,
			prompt: `${await transcript()}\n\n[This is your message number ${turn} of ${persona.turns}.]`
		});
		await sendMessage(id, text.trim());
		await finished(lessonJob(id));
	}
	startReview(id, learner.courseId);
	await finished(lessonJob(id));
	await finished(openingJob(learner.courseId));

	const after = await currentLearner(learner.userId);
	if (!after) throw new Error('No learner');
	const opening = await getOpening(learner.courseId);
	const shown = (await evidence()).filter(
		({ text, occasions }) =>
			occasions > (evidenceBefore.find((other) => other.text === text)?.occasions ?? 0)
	);
	const record = [
		`# Known before the lesson\n${before}`,
		goal &&
			`# What the lesson was for (only the teacher knows)\n${describeUnit(goal, learner.learning.code, progress.get(goal.id))}`,
		`# First greeting\n${greeting}`,
		`# Lesson, teacher in character: ${persona.style}\n${await transcript()}`,
		`# Summary shown to the learner\n${(await getLesson(id)).summary}`,
		`# Records after the lesson\n${await describeLearner(after)}`,
		goal && `# Shown on the path\n${shown.map(({ text }) => text).join('\n') || 'Nothing'}`,
		`# Next opening\n${opening?.greeting}\n${opening?.ideas.map((idea) => `[${idea}]`).join(' ')}`
	]
		.filter(Boolean)
		.join('\n\n');
	return { record, cost: costTable(costs.get(learner.userId) ?? []) };
}

async function judge(persona: Persona, record: string) {
	const criteria = [...CRITERIA, ...persona.expect];
	const { data } = await askClaude({
		user: persona.name,
		task: 'eval',
		model: 'opus',
		effort: 'medium',
		system: `You are an experienced language teacher reviewing a lesson that another teacher gave in a chat. The learner was simulated; judge only the teacher and the records. Judge every criterion separately and strictly, but fail one only for something that would matter to a real learner, and quote it. Keep each evidence under 50 words.\n\n${criteria.map((text, index) => `${index + 1}. ${text}`).join('\n')}`,
		prompt: record,
		schema: JUDGE_SCHEMA
	});
	const { verdicts } = data as {
		verdicts: { criterion: number; pass: boolean; evidence: string }[];
	};
	if (new Set(verdicts.map(({ criterion }) => criterion)).size !== criteria.length)
		throw new Error(`The judge gave ${verdicts.length} verdicts on ${criteria.length} criteria`);
	return verdicts.map((verdict) => ({ ...verdict, text: criteria[verdict.criterion - 1] ?? '' }));
}

await migrate();
const wanted = process.argv.slice(2);
const chosen = PERSONAS.filter(
	({ name, tuning }) =>
		!wanted.length || wanted.includes(name) || wanted.includes(tuning ? 'tuning' : 'check')
);
const folder = process.env.EVAL_OUT;
if (folder) mkdirSync(folder, { recursive: true });
await Promise.all(
	chosen.map(async (persona) => {
		const username = `eval-${persona.name}`;
		await db.delete(users).where(eq(users.username, username));
		try {
			const { record, cost } = await takeLesson(persona);
			if (folder) writeFileSync(`${folder}/${persona.name}.md`, record);
			const verdicts = await judge(persona, record);
			const passed = verdicts.filter(({ pass }) => pass).length;
			const failed = verdicts
				.filter(({ pass }) => !pass)
				.map(({ text, evidence }) => `- ${text}\n  ${evidence}`);
			console.log(
				[`\n\n======== ${persona.name}: ${passed}/${verdicts.length}`, ...failed, cost, record].join('\n\n')
			);
		} catch (error) {
			console.log(`\n\n======== ${persona.name}: did not finish: ${error}`);
			process.exitCode = 1;
		} finally {
			await db.delete(users).where(eq(users.username, username));
		}
	})
);
await closeDb();
