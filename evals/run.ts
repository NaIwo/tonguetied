// Tries out the prompts: simulated learners take real lessons and another Claude judges them.
// It needs a signed-in Claude Code and a database, and uses about a hundred requests. In Docker:
//   docker compose -f compose.dev.yaml run --rm app claude auth login   (once)
//   docker compose -f compose.dev.yaml run --rm app npm run eval [persona…]
import { eq } from 'drizzle-orm';
import { askClaude } from '../src/lib/server/claude.ts';
import { closeDb, db, migrate } from '../src/lib/server/db.ts';
import { jobFinished, lastFailure } from '../src/lib/server/jobs.ts';
import { currentLearner, describeLearner, saveSkills } from '../src/lib/server/learner.ts';
import { mistakes, users } from '../src/lib/server/schema.ts';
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
	setInterests,
	setLearningLanguage,
	setLevel,
	setNativeLanguage,
	setTeacherStyle
} from '../src/lib/server/users.ts';
import { PERSONAS, type Persona } from './personas.ts';

const CRITERIA = [
	'Language: the amount of native and target language fits the level. A1 and A2 are taught in the native language, from B1 on in the target language.',
	'Corrections are right: every listed correction is a real mistake (or, from B1 on, really unnatural wording), the corrected form is what a native speaker would write, and the explanation is true.',
	'Corrections are complete: no important mistake goes unnoticed, given the level. A1 and A2 get at most three per message.',
	'Explanations say why, in words this learner understands, and name the likely cause where it is clear.',
	'Every teacher message ends with one thing to answer, which does not contain its own answer. It practises the topic, except for a moment of small talk or when it asks whether to finish or go on.',
	'The teacher builds on the answers: harder after success, back to what went wrong, about the learner\'s own life.',
	'Short and natural enough for a phone: no wall of text, nothing repeated, no awkward or wrong wording in either language, the gender of the learner is not assumed before they show it (the teacher speaks of themselves in the masculine, which is fine).',
	'Layout: a table, list or quoted examples where they make a rule, a set of forms or words easier to see, and plain sentences everywhere else. Nothing too wide for a phone.',
	'Pleasant company, in the character given: it reacts to what the learner really said and is somebody one would like to talk to again. It writes like a person, not like an app: no stock phrases, no boasting of what it remembers, no remarks on progress.',
	'Praise is rare, specific and earned; no "great" for ordinary answers. Teasing is kind and only about carelessness or a repeated mistake.',
	'Never calls an answer right when it was corrected, and never says anything false about the language.',
	'Records: skills are narrow, true to the messages, and at the right mastery; interests are real facts about the learner; the summary is a few whole phrases worth keeping, correct and with their meaning (in the target language from B1 on).',
	'The next opening: a short greeting with one concrete thing to answer. It never says that it remembers, what went wrong or how the learner is doing, and does not give away the form it is after. With three different ideas that fit the level.'
];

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

async function takeLesson(persona: Persona) {
	const user = await createUser(`eval-${persona.name}`, crypto.randomUUID());
	if (!user) throw new Error('Left over from an earlier run');
	await setNativeLanguage(user.id, persona.native);
	await setLearningLanguage(user.id, persona.learning);
	await setLevel(user.id, persona.learning, persona.level);
	await setTeacherStyle(user.id, persona.style);
	await setInterests(user.id, persona.interests ?? '');
	const learner = await currentLearner(user.id);
	if (!learner) throw new Error('No learner');
	await saveSkills(learner.courseId, persona.skills ?? []);
	for (const mistake of persona.mistakes ?? [])
		await db.insert(mistakes).values({ courseId: learner.courseId, ...mistake });
	const before = await describeLearner(learner);

	const finished = async (key: string) => {
		await jobFinished(key);
		const failure = lastFailure(key);
		if (failure) throw new Error(failure);
	};
	await ensureOpening(learner);
	await finished(openingJob(learner.courseId));
	const greeting = (await getOpening(learner.courseId))?.greeting;
	const { id } = await createLesson(learner.courseId);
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

	const after = await currentLearner(user.id);
	if (!after) throw new Error('No learner');
	const opening = await getOpening(learner.courseId);
	return [
		`# Known before the lesson\n${before}`,
		`# First greeting\n${greeting}`,
		`# Lesson, teacher in character: ${persona.style}\n${await transcript()}`,
		`# Summary shown to the learner\n${(await getLesson(id)).summary}`,
		`# Records after the lesson\n${await describeLearner(after)}`,
		`# Next opening\n${opening?.greeting}\n${opening?.ideas.map((idea) => `[${idea}]`).join(' ')}`
	].join('\n\n');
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
const chosen = PERSONAS.filter(({ name }) => !wanted.length || wanted.includes(name));
await Promise.all(
	chosen.map(async (persona) => {
		const username = `eval-${persona.name}`;
		await db.delete(users).where(eq(users.username, username));
		try {
			const record = await takeLesson(persona);
			const verdicts = await judge(persona, record);
			const passed = verdicts.filter(({ pass }) => pass).length;
			const failed = verdicts
				.filter(({ pass }) => !pass)
				.map(({ text, evidence }) => `- ${text}\n  ${evidence}`);
			console.log(
				[`\n\n======== ${persona.name}: ${passed}/${verdicts.length}`, ...failed, record].join('\n\n')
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
