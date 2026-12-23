// Has Claude write words: for a topic, and for what the learner has saved on the way. Everything
// here runs as a job, like in teacher.ts.
import { and, eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { inTurn } from '../answers.ts';
import { askClaude, ClaudeError, explainFailure } from '../claude.ts';
import { db } from '../db.ts';
import { questionsOf, recallEntries, rememberEntries, rememberProposed } from '../dictionary.ts';
import { currentJob, hasJustFailed, startJob } from '../jobs.ts';
import { describeLearner, learnerOfCourse, type Learner } from '../learner.ts';
import { claudeLimit } from '../limits.ts';
import { describeUnit, isStillOn, pathFor } from '../path.ts';
import { courses, lessons, messages, words, type Proposal, type WordDraft } from '../schema.ts';
import type { Unit } from '../../path.ts';
import { TOPIC_MAX, type Direction } from '../../words.ts';
import { readWords, withoutNeighbours } from './drafts.ts';
import { wordKey } from './keys.ts';
import {
	completionPrompt,
	completionRequest,
	proposalPrompt,
	proposalRequest,
	topicsPrompt
} from './prompts.ts';
import {
	addWords,
	cleanDraft,
	completeWord,
	indexWords,
	listDrafts,
	listRelatives,
	listKnown,
	TOPICS_SHOWN,
	listTopics,
	makeCards,
	WordIndex,
	type NewWord
} from './store.ts';

export const proposalJob = (courseId: string) => `words:${courseId}`;
export const completionJob = (courseId: string) => `drafts:${courseId}`;
export const topicsJob = (courseId: string) => `topics:${courseId}`;

/** What a job tells the page while words are being written. */
export type WordsSoFar = { topic: string; count: number; words: { term: string; meaning: string }[] };

/** Every one is paid for with every question. All of them are checked here. */
const TERMS_SHOWN = 300;
const ROUNDS = 3;

/** Words the learner has used at least twice in lessons. */
async function wordsUsed(courseId: string) {
	const rows = await db
		.select({ text: messages.text })
		.from(messages)
		.innerJoin(lessons, eq(lessons.id, messages.lessonId))
		.where(and(eq(lessons.courseId, courseId), eq(messages.author, 'learner')));
	const counts = new Map<string, number>();
	for (const { text } of rows)
		for (const word of new Set(text.toLowerCase().match(/[\p{L}\p{M}]{3,}/gu) ?? []))
			counts.set(word, (counts.get(word) ?? 0) + 1);
	return [...counts]
		.filter(([, times]) => times > 1)
		.sort(([, a], [, b]) => b - a)
		.slice(0, 400)
		.map(([word]) => word);
}

async function propose(
	learner: Learner,
	topic: string,
	count: number,
	unit: Unit | null,
	report: (progress: WordsSoFar) => void
) {
	const { courseId, learning } = learner;
	const [taken, has, topics, uses, about] = await Promise.all([
		indexWords(courseId),
		listKnown(courseId, `${topic} ${unit?.title ?? ''}`, TERMS_SHOWN),
		listTopics(courseId, TOPICS_SHOWN),
		wordsUsed(courseId),
		describeLearner(learner)
	]);
	const chosen: WordDraft[] = [];
	const rejected: string[] = [];

	/** The words of an answer that are new. Does not remember them, as it may still grow. */
	const pick = (written: string) => {
		const keyOf = ({ term, kind }: WordDraft) => ({ ...wordKey(term, learning.code), kind });
		const own = new WordIndex(chosen.map(keyOf));
		const fresh: WordDraft[] = [];
		const known: string[] = [];
		for (const { number: _, ...word } of readWords(written)) {
			const key = keyOf(word);
			if (!key.key) continue;
			if (taken.find(key) || own.find(key)) {
				known.push(word.term);
				continue;
			}
			own.add(key);
			fresh.push(cleanDraft(word));
		}
		return { fresh, known };
	};

	for (let round = 0; round < ROUNDS && chosen.length < count; round++) {
		// The first question was counted when the learner asked for it.
		if (round && !claudeLimit.hit(learner.userId)) break;
		const missing = count - chosen.length;
		const { text } = await askClaude({
			user: learner.userId,
			task: 'words',
			model: learner.helperModel,
			effort: 'low',
			once: true,
			system: proposalPrompt(learner),
			// Some will be among the words it has not been shown.
			prompt: proposalRequest(topic, has.isAll ? missing : missing + Math.ceil(missing / 2) + 1, {
				has,
				uses,
				rejected: [...rejected, ...chosen.map(({ term }) => term)],
				topics,
				about,
				unit: unit ? describeUnit(unit, learning.code) : ''
			}),
			onText: (written) => {
				const finished = written.slice(0, written.lastIndexOf('\n') + 1);
				const words = [...chosen, ...pick(finished).fresh].slice(0, count);
				report({ topic, count, words: words.map(({ term, meaning }) => ({ term, meaning })) });
			}
		});
		await rememberProposed(learner, withoutNeighbours(readWords(text), learning.code));
		const { fresh, known } = pick(text);
		chosen.push(...fresh.slice(0, missing));
		rejected.push(...known);
		if (!fresh.length && !known.length) {
			// The topic has no more words, unless Claude has not written any at all.
			if (!round && text.trim()) throw noWords(text);
			break;
		}
	}
	return withoutNeighbours(chosen, learning.code);
}

/** With a unit, the words are the ones it needs. */
export const startProposal = (
	courseId: string,
	topic: string,
	count: number,
	unit: Unit | null = null
) =>
	startJob<WordsSoFar>(
		proposalJob(courseId),
		'propose',
		async (report) => {
			report({ topic, count, words: [] });
			const learner = await learnerOfCourse(courseId);
			const words = await propose(learner, topic, count, unit, report);
			await saveProposal(courseId, { id: randomUUID(), topic, words });
		},
		explainFailure
	);

export const saveProposal = (courseId: string, proposal: Proposal | null) =>
	db.update(courses).set({ proposal }).where(eq(courses.id, courseId));

export async function getProposal(courseId: string) {
	const [course] = await db
		.select({ proposal: courses.proposal, topics: courses.topics })
		.from(courses)
		.where(eq(courses.id, courseId));
	return { proposal: course?.proposal ?? null, topics: course?.topics ?? null };
}

/**
 * Saves the words of a proposal: ones to learn with flashcards, ones the learner knows without.
 * Returns how many there are to learn, or null if the choices were made for another proposal.
 */
export async function acceptProposal(
	learner: Learner,
	id: string,
	choices: ('learn' | 'know' | 'skip')[],
	directions: readonly Direction[]
) {
	const { courseId } = learner;
	const { proposal, topics } = await getProposal(courseId);
	if (proposal?.id !== id) return null;
	const drafts = proposal.words.flatMap((word, index) => {
		const choice = choices[index];
		return choice === 'learn' || choice === 'know' ? [{ ...word, known: choice === 'know' }] : [];
	});
	const saved = await addWords(learner, drafts);
	const toLearn = saved.flatMap((word, index) => (word && !drafts[index]?.known ? [word.id] : []));
	if (toLearn.length) await makeCards(courseId, toLearn, directions);
	const left = topics?.filter((topic) => topic !== proposal.topic) ?? [];
	await db
		.update(courses)
		.set({ proposal: null, topics: left.length ? left : null })
		.where(eq(courses.id, courseId));
	return toLearn.length;
}

const DRAFTS_AT_ONCE = 20;
const RELATIVES_SHOWN = 20;

/** Who saves a word often saves the next one soon, and one question will do for all of them. */
const COLLECTED_FOR = 10_000;
const COLLECTED_MAX = 60_000;
/** By course, while it waits: `more` waits a little longer, `enough` does not wait any more. */
const collecting = new Map<string, { more: () => void; enough: () => void }>();

async function collect(courseId: string) {
	const end = Date.now() + COLLECTED_MAX;
	await new Promise<void>((enough) => {
		let timer: ReturnType<typeof setTimeout> | undefined;
		const more = () => {
			clearTimeout(timer);
			timer = setTimeout(enough, Math.min(COLLECTED_FOR, end - Date.now()));
		};
		collecting.set(courseId, { more, enough });
		more();
	});
	collecting.delete(courseId);
}

type Draft = Awaited<ReturnType<typeof listDrafts>>[number];
/** `about`: the only word of the last question, which was not answered. */
type Asking = { isCounted: boolean; about: string };

/** Completes words, with what is known of them or by asking. Returns false if nothing more may be asked. */
async function complete(learner: Learner, drafts: Draft[], ask: Asking) {
	const { courseId, userId } = learner;
	// What Claude could make nothing of stays as it is, or it would be asked for ever.
	const finish = async (id: string, word?: WordDraft) => {
		if (!word || !(await completeWord(learner, id, word))) await leaveAsIs(id);
	};
	const entries = await recallEntries(learner, drafts);
	const open: Draft[] = [];
	for (const [index, draft] of drafts.entries()) {
		const entry = entries[index];
		if (entry) await finish(draft.id, entry);
		else open.push(draft);
	}
	const [first, ...others] = open;
	if (!first) return true;
	if (!ask.isCounted && !claudeLimit.hit(userId)) return false;
	ask.isCounted = false;
	const [has, topics] = await Promise.all([
		listRelatives(learner, open.map(({ id }) => id), RELATIVES_SHOWN),
		listTopics(courseId, TOPICS_SHOWN)
	]);
	const { text } = await askClaude({
		user: userId,
		task: 'word-details',
		model: learner.helperModel,
		effort: 'low',
		once: true,
		system: completionPrompt(learner),
		prompt: completionRequest(open, { has, topics })
	});
	const words = withoutNeighbours(readWords(text), learner.learning.code);
	const written = new Map(words.map((word) => [word.number, word]));
	const answered = open.findLastIndex((_, index) => written.has(index + 1)) + 1;
	if (!answered) {
		if (others.length) throw noWords(text);
		// Claude leaves out what is not a word. To be sure, it is asked twice.
		if (ask.about === first.id) await leaveAsIs(first.id);
		ask.about = first.id;
		return true;
	}
	// The answer may have ended early. What comes after it is asked for again.
	const done = open.slice(0, answered).map((draft, index) => ({ draft, word: written.get(index + 1) }));
	for (const { draft, word } of done) await finish(draft.id, word);
	await rememberEntries(learner, done.flatMap(({ draft, word }) => (word ? [{ draft, word }] : [])));
	return true;
}

/** Completes the words the learner has saved as they found them, at once or when they are all there. */
export function startCompletion(courseId: string, waits = false) {
	if (!waits) collecting.get(courseId)?.enough();
	return startJob(
		completionJob(courseId),
		'complete',
		async () => {
			if (waits) await collect(courseId);
			const learner = await learnerOfCourse(courseId);
			// The first question was counted by the caller.
			const ask: Asking = { isCounted: true, about: '' };
			for (;;) {
				const drafts = await listDrafts(courseId, DRAFTS_AT_ONCE);
				if (!drafts.length) return;
				// Somebody else may be asking about one of them right now.
				const goesOn = await inTurn(questionsOf(learner, drafts), () => complete(learner, drafts, ask));
				// The rest is for later, see below.
				if (!goesOn) return;
			}
		},
		explainFailure
	);
}

/** Saves what was found in a lesson or a text as it is; Claude completes it in the background. */
export async function saveFound(learner: Learner, found: NewWord[]) {
	const { courseId, userId } = learner;
	// What is collected is asked for together.
	if (!collecting.has(courseId) && !claudeLimit.hit(userId)) return null;
	const added = await addWords(learner, found.map((word) => ({ ...word, draft: true })));
	const count = added.filter((word) => word?.isNew).length;
	if (count && !startCompletion(courseId, true)) collecting.get(courseId)?.more();
	return count;
}

const noWords = (text: string) =>
	new ClaudeError('failed', `No words in the answer: ${text.slice(0, 200)}`);

const leaveAsIs = (id: string) => db.update(words).set({ draft: false }).where(eq(words.id, id));

/** Called when somebody looks at their words: goes on where a failure or a restart stopped it. */
export async function ensureCompletion({ courseId, userId }: Learner) {
	const key = completionJob(courseId);
	collecting.get(courseId)?.enough();
	if (currentJob(key) || hasJustFailed(key) || !(await listDrafts(courseId, 1)).length) return;
	if (claudeLimit.hit(userId)) startCompletion(courseId);
}

const TOPICS_SCHEMA = {
	type: 'object',
	properties: { topics: { type: 'array', items: { type: 'string' } } },
	required: ['topics'],
	additionalProperties: false
};

/** Prepares ideas for topics, unless there are some. */
export async function ensureTopics(learner: Learner) {
	const { courseId, userId } = learner;
	const key = topicsJob(courseId);
	if (currentJob(key) || hasJustFailed(key) || (await getProposal(courseId)).topics) return;
	if (!claudeLimit.hit(userId)) return;
	startJob(
		key,
		'topics',
		async () => {
			const taken = await listTopics(courseId, TOPICS_SHOWN);
			const { unit, guidance, text: path } = await pathFor(learner);
			const { data } = await askClaude({
				user: userId,
				task: 'word-topics',
				model: learner.helperModel,
				effort: 'low',
				system: topicsPrompt(learner, guidance),
				prompt: [
					await describeLearner(learner),
					path,
					`Topics they have learned from:\n${taken.map((topic) => `- ${topic}`).join('\n') || '- none yet'}`
				]
					.filter(Boolean)
					.join('\n\n'),
				schema: TOPICS_SCHEMA
			});
			const ideas = (data as { topics: string[] }).topics
				.map((topic) => topic.replace(/\s+/g, ' ').trim())
				.filter((topic) => topic && topic.length <= TOPIC_MAX);
			if (!ideas.length) throw new ClaudeError('failed', 'There were no topics');
			// If not, the page asks again.
			if (!(await isStillOn(learner, unit))) return;
			await db
				.update(courses)
				.set({ topics: [...new Set(ideas)].slice(0, 6) })
				.where(eq(courses.id, courseId));
		},
		explainFailure
	);
}
