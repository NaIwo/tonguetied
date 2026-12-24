// Tries out the short prompts: greetings, ideas, words, texts and what is explained in them. First has
// everything written twice and kept under a name, then another Claude compares what was kept under
// several names, without knowing which is which. About fifty requests each time. In Docker:
//   docker compose -f compose.dev.yaml run --rm app node evals/short.ts …
//   … write NAME [kinds…] [--cases=beginner,german] [--helper=haiku] [--teacher=sonnet]
//   … judge NAME,NAME [kinds…] [--cases=…] [--judge=sonnet]
import { eq } from 'drizzle-orm';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { NoteKind } from '../src/lib/reading.ts';
import { askClaude, trackUsage } from '../src/lib/server/claude.ts';
import { closeDb, db, migrate } from '../src/lib/server/db.ts';
import { jobFinished, lastFailure } from '../src/lib/server/jobs.ts';
import { findUnit } from '../src/lib/path.ts';
import { SECTIONS } from '../src/lib/reading.ts';
import { currentLearner, describeLearner, saveSkills, type Learner } from '../src/lib/server/learner.ts';
import { writeNotes } from '../src/lib/server/meanwhile.ts';
import { newIn } from '../src/lib/server/beginner.ts';
import { chooseUnit, getPath, knownSoFar, pathFor, setFollowPath } from '../src/lib/server/path.ts';
import { askForClip, clipJob } from '../src/lib/server/listening/writer.ts';
import { findClip, roundOf } from '../src/lib/server/listening/store.ts';
import { describeExercise } from '../src/lib/server/practice/prompts.ts';
import { exercisesOf } from '../src/lib/server/practice/rounds.ts';
import { ensureIdeas, getShelves, ideasJob } from '../src/lib/server/reading/ideas.ts';
import {
	addNote,
	addText,
	fillText,
	findText,
	getBody,
	getPage,
	listNotes
} from '../src/lib/server/reading/store.ts';
import {
	glossJob,
	lookUp,
	noteJob,
	startGlosses,
	startNote,
	startWriting,
	textJob
} from '../src/lib/server/reading/writer.ts';
import { courses, mistakes, users, words } from '../src/lib/server/schema.ts';
import { getOpening } from '../src/lib/server/teacher/lessons.ts';
import { openingJob, startOpening } from '../src/lib/server/teacher/teacher.ts';
import {
	createUser,
	renameUser,
	setInterests,
	setLearningLanguage,
	setLevel,
	setModels,
	setNativeLanguage,
	setTeacherStyle
} from '../src/lib/server/users.ts';
import { addWords } from '../src/lib/server/words/store.ts';
import {
	completionJob,
	ensureTopics,
	getProposal,
	proposalJob,
	startCompletion,
	startProposal,
	topicsJob
} from '../src/lib/server/words/writer.ts';
import { DEFAULT_HELPER_MODEL, DEFAULT_TEACHER_MODEL } from '../src/lib/validation.ts';
import { PASSAGES } from './passages.ts';
import { PERSONAS, type Persona } from './personas.ts';

type Case = Pick<Persona, 'native' | 'learning' | 'level' | 'interests' | 'skills' | 'mistakes' | 'style'> & {
	called: string;
	/** Of the path, or nothing for somebody who goes their own way. */
	unit?: string;
	/** What they want words about, or nothing for the unit. */
	topic: string;
	/** Found in a text or a lesson, with the sentence it is from. */
	found: [term: string, context: string][];
	/** What they want to read. */
	about: string;
	asks: { quote: string; kind: NoteKind; question?: string }[];
	/** The kinds it is for, if not for all. */
	only?: string[];
};

/** Somebody in one of the first topics, who has nothing but its phrases. */
const newcomer = (native: string, learning: string, unit: string): Case => ({
	...{ native, learning, unit, level: 'A1', style: 'warm', interests: 'cooking\ncycling', called: 'Alex' },
	...{ topic: '', found: [], about: '', asks: [], only: ['text', 'clip'] }
});

function persona(name: string) {
	const found = PERSONAS.find((one) => one.name === name);
	if (!found) throw new Error(`There is no ${name}`);
	return found;
}

const CASES: Record<string, Case> = {
	'first-italian': newcomer('en', 'it', 'first-words'),
	'first-polish': newcomer('en', 'pl', 'first-words'),
	'me-italian': newcomer('pl', 'it', 'about-me'),
	'me-polish': newcomer('en', 'pl', 'about-me'),
	beginner: {
		...persona('beginner'),
		called: 'Ola',
		unit: 'first-words',
		topic: '',
		found: [
			['prisa', 'El camarero se llama Andrés y hoy tiene mucha prisa.'],
			['queda', 'En la silla queda un sombrero gris.'],
			['parada', 'Te espero en la parada de siempre.'],
			['cuenta', 'Deja el dinero de la cuenta en la barra.'],
			['kelner', 'El kelner trae el café.']
		],
		about: '',
		asks: [
			{ quote: 'El autobús acaba de salir.', kind: 'explain' },
			{ quote: 'lleva', kind: 'examples' }
		]
	},
	german: {
		native: 'en',
		learning: 'de',
		level: 'A2',
		interests: 'cooking\nold radios',
		skills: [
			{ name: 'Perfekt with sein', mastery: 'weak', note: 'Writes "ich habe gegangen"' },
			{ name: 'Dative after mit', mastery: 'improving', note: 'Sometimes "mit mein Bruder"' },
			{ name: 'Ordering in a restaurant', mastery: 'known', note: 'No mistakes' }
		],
		style: 'direct',
		called: 'Sam',
		unit: 'feeling-ill',
		topic: '',
		found: [
			['hörte auf', 'So hörte es wieder auf zu kochen.'],
			['begegnete', 'Es begegnete ihm da eine alte Frau.'],
			['satt', 'Sie isst sich satt.'],
			['Rand', 'Der Brei steigt über den Rand hinaus.']
		],
		about: 'something that goes wrong in a kitchen',
		asks: [
			{ quote: 'es begegnete ihm da eine alte Frau', kind: 'explain' },
			{ quote: 'hörte', kind: 'question', question: 'Why is "auf" so far away?' }
		]
	},
	climber: {
		native: 'pl',
		learning: 'en',
		level: 'B1',
		interests: 'wspinaczka skałkowa\nkryminały',
		skills: [
			{ name: 'Present perfect with for and since', mastery: 'weak', note: 'Writes "I climb since 2015"' },
			{ name: 'Articles: first mention and known things', mastery: 'weak', note: 'Leaves them out: "I bought rope"' },
			{ name: 'Second conditional', mastery: 'improving', note: 'Right with help' }
		],
		mistakes: [
			{ wrong: 'I climb since 2015', right: "I've been climbing since 2015", why: 'It began in the past and still goes on.' },
			{ wrong: 'I am agree', right: 'I agree', why: '**Agree** is a verb of its own.' },
			{ wrong: 'He said me', right: 'He told me', why: '**Say** does not take a person directly.' }
		],
		style: 'cheeky',
		called: 'Kasia',
		unit: 'agreeing',
		topic: 'wspinaczka',
		found: [
			['out of order', 'It was my liver that was out of order.'],
			['hardly', 'He hardly knew what he was doing.'],
			['fits of giddiness', 'He felt fits of giddiness come over him.'],
			['tell', 'the symptoms by which a man could tell when his liver was out of order']
		],
		about: 'kryminał na ściance wspinaczkowej',
		asks: [
			{ quote: 'fits of giddiness come over him', kind: 'explain' },
			{ quote: 'out of order', kind: 'rephrase' }
		]
	},
	polish: {
		...persona('polish'),
		called: 'Sam',
		unit: 'at-the-cafe',
		topic: '',
		found: [
			['odjechał', 'Autobus właśnie odjechał.'],
			['rogu', 'Ola wchodzi do kawiarni na rogu.'],
			['patrzy', 'Ola patrzy na stolik pod oknem.'],
			['ludzi', 'W środku jest dużo ludzi.'],
			['zimną', 'Poproszę zimną wodę.']
		],
		about: '',
		asks: [
			{ quote: 'Nie ma tam nikogo.', kind: 'explain' },
			{ quote: 'wraca', kind: 'examples' }
		]
	},
	'polish-german': {
		...persona('polish-german'),
		called: 'Jonas',
		topic: 'Ärger mit dem Vermieter',
		found: [
			['zamyślony', 'Był zawsze głęboko zamyślony.'],
			['wziął', 'Na wszelki wypadek wziął parasol.'],
			['dał sobie radę', 'Nikt mu nie pomógł, ale dał sobie radę.'],
			['przyzwyczaiła się', 'Szybko przyzwyczaiła się do hałasu.']
		],
		about: 'eine Wohnung in Łódź und ein seltsamer Vermieter',
		asks: [
			{ quote: 'posuwał się z wolna', kind: 'explain' },
			{ quote: 'chodził', kind: 'question', question: 'Dlaczego nie „szedł”?' }
		]
	},
	free: {
		...persona('old-mistakes'),
		called: 'Kuba',
		topic: 'kłótnia z sąsiadem',
		found: [
			['se me da mal', 'No se le da mal, la verdad.'],
			['quedado', 'Esta noche hemos quedado otra vez.'],
			['da con', 'A ver si da usted con la nota que me falta.'],
			['colorado', 'Me puse colorado.']
		],
		about: 'list do sąsiada',
		asks: [
			{ quote: 'A ver si da usted con la nota que me falta.', kind: 'explain' },
			{ quote: 'echo de menos', kind: 'examples' }
		]
	},
	advanced: {
		...persona('advanced'),
		interests: 'theatre\nvegetable gardening',
		called: 'Robin',
		topic: 'mauvaise foi',
		found: [
			['dot', "Elle n'avait pas de dot."],
			['commis', 'un petit commis du ministère']
		],
		about: '',
		asks: [
			{ quote: 'elle se laissa marier', kind: 'explain' },
			{ quote: 'malheureuse comme une déclassée', kind: 'rephrase' }
		]
	}
};

type Output = {
	kind: string;
	name: string;
	/** What it had to do and for whom, for the judge. */
	given: string;
	written: string;
	calls: number;
	input: number;
	output: number;
	seconds: number;
};

const done = async (key: string) => {
	await jobFinished(key);
	const failure = lastFailure(key);
	if (failure) throw new Error(`${key}: ${failure}`);
};

const list = (items: string[] | null | undefined) => (items ?? []).map((item) => `- ${item}`).join('\n');

async function open(learner: Learner, name: string) {
	const passage = PASSAGES[name];
	if (!passage) throw new Error(`There is no text for ${name}`);
	const id = await addText(learner.courseId);
	await fillText(id, learner, passage);
	const page = await getPage(id, 1);
	if (!page) throw new Error('No page');
	return { id, page, ...passage };
}

const EVERY: (keyof typeof CASES)[] = Object.keys(CASES);
type Kind = {
	/** What is asked, for the judge. */
	task: string;
	criteria: string[];
	/** How often, to see whether it is something else every time. */
	times?: number;
	/** So much to check that the judge gets one learner at a time. */
	isLong?: boolean;
	write: (learner: Learner, one: Case, name: string) => Promise<{ written: string; asked?: string }>;
};

const FITS = 'Nothing assumes whether the learner is a man or a woman, in any language, unless what is known about them says it. The teacher may be masculine.';
const PRIVATE = 'Nothing is there only because of today: no account, no email address, no date, season or holiday.';

const KINDS: Record<string, Kind> = {
	opening: {
		task: 'How the next lesson in a chat with a teacher begins: a greeting of at most 25 words, and three ideas the learner can tap instead of answering.',
		times: 2,
		criteria: [
			'The greeting and the ideas are in the native language at A1 and A2, with at most a few easy words of the other one, and in the language being learned, easy enough, from B1 on.',
			'Faultless and natural: every sentence is what somebody would really text, in both languages.',
			'The greeting holds one concrete thing that is easy and tempting to answer at this level. Not a riddle, not odd, not something nobody would ask.',
			'It leads to what the unit is for, if there is one, or to a mistake or an interest. If it is after a form, it does not give it away.',
			'It sounds like a person: no stock phrases, no hollow enthusiasm, nothing about what the teacher remembers or how the learner is doing.',
			'The ideas are three different, concrete things worth fifteen minutes, make sense as a message from the learner, fit the level and the unit, and are not what they already know.',
			'The two runs are not about the same scene and are not built the same way.',
			FITS,
			PRIVATE
		],
		async write({ courseId }) {
			startOpening(courseId);
			await done(openingJob(courseId));
			const opening = await getOpening(courseId);
			return { written: `${opening?.greeting}\n${list(opening?.ideas)}` };
		}
	},
	topics: {
		task: 'Six topics the learner could choose to learn twenty new words from.',
		times: 2,
		criteria: [
			'In the native language at A1 and A2, in the language being learned from B1 on, without mistakes and worded as somebody would word it.',
			'Each is narrow and concrete, and still has twenty useful words of its own.',
			'They fit the level and lead to words that this person can use soon.',
			'With a unit, the first ones serve what it is for. The rest go with what is known about the learner.',
			'They differ from each other, make one curious, and are not the usual chapters of a textbook.',
			PRIVATE
		],
		async write(learner) {
			await db.update(courses).set({ topics: null }).where(eq(courses.id, learner.courseId));
			await ensureTopics(learner);
			await done(topicsJob(learner.courseId));
			return { written: list((await getProposal(learner.courseId)).topics) };
		}
	},
	ideas: {
		task: 'Titles on the covers of texts that could be written, of three to seven words each, on three shelves: made-up stories, true things that are good to know, and made-up letters. A tap on one has it written as a text of two to eight minutes. After each is what is drawn on its cover.',
		times: 2,
		criteria: [
			'In the native language at A1 and A2, in the language being learned from B1 on, without mistakes and easy enough to understand.',
			'A grown-up who could look at anything else on the phone would tap it in their own language: something real, useful, or with something at stake. Not cute, no little mishap, no riddle, nothing that sounds like a lesson or a guidebook.',
			'One sees at once what it is about.',
			'What is told as real is really true.',
			'Nothing shows which unit they are on or how little they know.',
			'They are about all kinds of things and built in different ways, and the two runs differ.',
			'What is drawn goes with the title.',
			PRIVATE
		],
		async write(learner) {
			await db.update(courses).set({ textIdeas: null }).where(eq(courses.id, learner.courseId));
			await ensureIdeas(learner);
			await Promise.all(SECTIONS.map(({ kind }) => done(ideasJob(learner.courseId, kind))));
			const shelves = await getShelves(learner.courseId);
			const shelf = ({ kind, title }: (typeof SECTIONS)[number]) =>
				`# ${title}\n${list(shelves[kind]?.map((idea) => `${idea.title} (${idea.drawing})`))}`;
			return { written: SECTIONS.map(shelf).join('\n\n') };
		}
	},
	notes: {
		task: 'Notes on the two languages of the learner and on the people who speak the new one, read one at a time while a page is being made.',
		criteria: [
			'Every note is true in all it says about both languages, where a word comes from, and what most people do there today. One that is wrong is serious.',
			'In the native language at A1 and A2, in the language being learned from B1 on, faultless and natural, and one understands it at once.',
			'It is about just these two languages or a habit that comes with a phrase, no cliché and no fact about a country, and most people who begin to learn would not know it.',
			'It says the thing itself: no question, no praise, no advice, nothing about how interesting it is.',
			'They are of different kinds, and none says the same as another.'
		],
		async write(learner) {
			return { written: list((await writeNotes(learner, [])).notes) };
		}
	},
	words: {
		task: 'Ten words for flashcards on a topic: the word, its meaning in the native language, an example with its translation, a note on what goes wrong with it, and related words.',
		criteria: [
			'Every word exists, is spelled right and in its dictionary form, with the right article.',
			'The meaning is right, in the native language, and tells which word is asked for.',
			'The words are what this person needs first for the topic at this level: neither too basic nor too rare, and of several kinds.',
			'The examples are natural, not harder than the level, and show what the word means. The translations are natural.',
			'The notes are true, in the native language, and say something worth knowing. An empty note is fine, an idle one is not.',
			'Related words are really related in the way it says.'
		],
		async write({ courseId, ...learner }, { topic }) {
			const { unit } = await getPath({ courseId, ...learner });
			startProposal(courseId, topic || unit?.title || '', 10, topic ? null : unit);
			await done(proposalJob(courseId));
			const { proposal } = await getProposal(courseId);
			return {
				asked: topic || unit?.title,
				written: (proposal?.words ?? []).map((word) => JSON.stringify(word)).join('\n')
			};
		}
	},
	details: {
		task: 'Words the learner has saved from texts are turned into flashcards.',
		criteria: [
			'The word is the dictionary form of what was saved, with the right article. An expression stays an expression.',
			'The meaning is the one it has in that sentence, in the native language.',
			'The example is natural, correct and shows the meaning, with a natural translation.',
			'The note is true and worth knowing, or empty.',
			'Related words are really related in the way it says.'
		],
		async write(learner, { found }) {
			const { courseId } = learner;
			await db.delete(words).where(eq(words.courseId, courseId));
			await addWords(learner, found.map(([term, context]) => ({ term, context, draft: true })));
			startCompletion(courseId);
			await done(completionJob(courseId));
			const rows = await db.select().from(words).where(eq(words.courseId, courseId)).orderBy(words.id);
			await db.delete(words).where(eq(words.courseId, courseId));
			return {
				asked: found.map(([term, context]) => `${term} (${context})`).join('\n'),
				written: rows
					.map(({ term, meaning, kind, topic, example, exampleMeaning, note }) =>
						JSON.stringify({ term, meaning, kind, topic, example, exampleMeaning, note })
					)
					.join('\n')
			};
		}
	},
	text: {
		task: 'A text of about 100 words to read, for pleasure and to pick up the language. In the first topics it is much shorter, as they have only a few phrases. Of those learners it says what they know and which words of the text the app does not find there; names and words that are alike in both languages do not matter.',
		criteria: [
			'Faultless, natural language: every sentence is what a native speaker would really say or write at this moment. Serious: a sentence nobody would say, such as "He has a small backpack and an address", a verb that does not go with its object, an answer that does not fit.',
			'Right for the level: at most one word in thirty is new, sentences as long as this learner can follow. Where it says what they know, a handful of new words that explain themselves and no other grammar: somebody with only that can follow every line. Serious: they could not follow it.',
			'It is what they asked for and keeps what that promises. If they asked for nothing and are on a unit, people in it do what the unit is for, several times.',
			'One wants to know how it goes on: concrete, with a point and a good ending, and it makes sense.',
			'No stock phrases, no moral, no filler, nothing false.',
			'The title is good and gives nothing away.',
			PRIVATE
		],
		async write(learner, { about, unit }) {
			const { courseId } = learner;
			const request = { about, length: 'short' } as const;
			const id = await addText(courseId, request, unit);
			startWriting({ id, courseId, request, unit: unit ?? null });
			await done(textJob(id));
			const text = await findText(courseId, id);
			const known = await knownSoFar(learner, findUnit(unit ?? null));
			const news = known && newIn(await getBody(id), known, learner.learning.code);
			if (news) console.log(`${learner.name}, ${learner.learning.code}, ${unit}: ${news.length} words outside what they know: ${news.join(', ')}`);
			return { asked: [about || 'nothing in particular', known?.text].filter(Boolean).join('\n\n'), written: `# ${text?.title}\n\n${await getBody(id)}` };
		}
	},
	clip: {
		task: 'Something to listen to, read out by voices, and a few exercises about it. Who listens does not see it. It is for one of the first topics, so they have only a few phrases: it says what they know, and which words the app does not find there; names and words that are alike in both languages do not matter.',
		criteria: [
			'Every line is what a native speaker would really say at this moment. Serious: a sentence nobody would say, a verb that does not go with its object, an answer that does not fit the question.',
			'Somebody with only what they know can follow every line by ear: hardly a new word, no other grammar, short lines, and not many. Serious: they could not follow it.',
			'Two people really talk with each other: they take turns, both ask and both answer, and nobody answers themselves or asks what the other has just said.',
			'It is one small whole that makes sense, and one hears who they are to each other.',
			'The topic comes up several times in the way it is really used.',
			'The questions are easy for whoever has understood one line, have one right answer, and cannot be answered without listening. Right answers are right.',
			'The meanings of the lines are natural and say the same.',
			PRIVATE
		],
		async write(learner, { unit = null }) {
			const { courseId } = learner;
			const id = await askForClip(learner, { about: '', unit, form: null });
			await done(clipJob(id));
			const [clip, round] = [await findClip(courseId, id), await roundOf(id)];
			if (!clip || !round) throw new Error('No recording');
			const said = clip.lines.map(({ speaker, text }) => `${speaker}: ${text}`).join('\n');
			const known = await knownSoFar(learner, findUnit(unit));
			const news = known && newIn(said, known, learner.learning.code);
			if (news) console.log(`${learner.name}, ${learner.learning.code}, ${unit}: ${news.length} words outside what they know: ${news.join(', ')}`);
			const asked = (await exercisesOf(round.id)).map(describeExercise);
			return {
				asked: known?.text,
				written: `# ${clip.title} (${clip.form})\n${clip.situation}\n\n${clip.lines.map(({ speaker, text, meaning }) => `${speaker}: ${text} (${meaning})`).join('\n')}\n\nExercises:\n${asked.join('\n')}`
			};
		}
	},
	gloss: {
		isLong: true,
		task: 'What the words of a page mean, for whoever taps them. Each line has the word as it stands there, its dictionary form, the meaning in the native language, and which form it is here.',
		criteria: [
			'The meaning is the one the word has in this very sentence, in natural words of the native language. A wrong one is serious. Check every line.',
			'The dictionary form is right, with the right article where the language shows the gender by it.',
			'The form is named rightly, in the native language.',
			'Words that mean something only together are explained together. A word whose other part stands elsewhere is explained as the whole.',
			'Nothing that this learner is likely to tap is missing. List each missing word.',
			'Nothing is there that nobody at this level would tap.'
		],
		async write(learner, _, name) {
			const { id, title, page } = await open(learner, name);
			startGlosses(learner, title, page);
			await done(glossJob(page.id));
			const { glosses = [] } = (await getPage(id, 1)) ?? {};
			return {
				asked: page.body,
				written: glosses.map(({ text, base, meaning, note }) => [text, base, meaning, note].join(' | ')).join('\n')
			};
		}
	},
	'look-up': {
		task: 'What two words that were tapped mean: as they stand there, dictionary form, meaning in the native language, and which form it is here.',
		criteria: [
			'The meaning is the one it has in this very sentence, in natural words of the native language.',
			'If the word is a part of an expression or of a separated verb, the whole is explained.',
			'The dictionary form and the form here are right, and the form is named in the native language.'
		],
		async write(learner, _, name) {
			const { page, taps } = await open(learner, name);
			const lines = [];
			for (const text of taps) {
				const gloss = await lookUp(learner, page, { start: page.body.indexOf(text), text });
				lines.push(`${text}: ${[gloss?.text, gloss?.base, gloss?.meaning, gloss?.note].join(' | ')}`);
			}
			return { asked: `${taps.join(', ')} in:\n${page.body}`, written: lines.join('\n') };
		}
	},
	note: {
		task: 'Answers to what the learner asks about passages of a text: to explain it, to show it in other sentences, other ways of saying it, or a question of their own.',
		criteria: [
			'Everything it says is true, and it is about what the passage means here.',
			'It is what they asked for, right away, and clear to somebody at this level.',
			'Explanations are in the native language at A1 and A2, in easy words of the language being learned from B1 on.',
			'Examples are natural, differ from each other and have a natural translation.',
			'Nothing is idle: no introduction, no praise, nothing they did not ask.',
			FITS
		],
		async write(learner, { asks }, name) {
			const { id, page } = await open(learner, name);
			for (const { quote, kind, question = '' } of asks) {
				const start = page.body.indexOf(quote);
				if (start < 0) throw new Error(`Not in the text: ${quote}`);
				const note = await addNote(page.id, { start, quote, kind, question });
				startNote(learner, id, page, note);
				await done(noteJob(id));
			}
			const said = await listNotes(page.id);
			return {
				asked: `${asks.map(({ quote, kind, question = '' }) => `${kind}: "${quote}" ${question}`).join('\n')}\nin:\n${page.body}`,
				written: said.map(({ quote, answer }) => `## ${quote}\n${answer}`).join('\n\n')
			};
		}
	}
};

const FOLDER = join(tmpdir(), 'tonguetied-evals');
const fileOf = (label: string) => join(FOLDER, `${label}.json`);
const args = process.argv.slice(4).filter((arg) => !arg.startsWith('--'));
const option = (name: string, otherwise: string) =>
	process.argv.find((arg) => arg.startsWith(`--${name}=`))?.split('=')[1] ?? otherwise;
const chosen = args.length ? args : Object.keys(KINDS);
const kindOf = (name: string) => {
	const kind = KINDS[name];
	if (!kind) throw new Error(`There is no ${name}. There are ${Object.keys(KINDS).join(', ')}`);
	return kind;
};

/** A learner of its own for each kind, so that all of them can write at the same time. */
async function newLearner(username: string, one: Case) {
	const user = await createUser(username, crypto.randomUUID());
	if (!user) throw new Error('Left over from an earlier run');
	await renameUser(user.id, one.called);
	await setNativeLanguage(user.id, one.native);
	await setLearningLanguage(user.id, one.learning);
	await setLevel(user.id, one.learning, one.level);
	await setTeacherStyle(user.id, one.style);
	await setInterests(user.id, one.interests ?? '');
	await setModels(user.id, option('teacher', DEFAULT_TEACHER_MODEL), option('helper', DEFAULT_HELPER_MODEL));
	await setFollowPath(user.id, Boolean(one.unit));
	const learner = await currentLearner(user.id);
	if (!learner) throw new Error('No learner');
	const { courseId } = learner;
	const unit = findUnit(one.unit ?? null);
	if (unit) await chooseUnit(courseId, unit);
	await saveSkills(courseId, one.skills ?? []);
	for (const mistake of one.mistakes ?? []) await db.insert(mistakes).values({ courseId, ...mistake });
	return learner;
}

async function write(label: string) {
	await migrate();
	const outputs: Output[] = [];
	const spent = new Map<string, { calls: number; input: number; output: number }>();
	trackUsage(({ user }, { input, cacheWrites, cacheReads, output }) => {
		const before = spent.get(user) ?? { calls: 0, input: 0, output: 0 };
		spent.set(user, {
			calls: before.calls + 1,
			input: before.input + input + cacheWrites + cacheReads,
			output: before.output + output
		});
	});
	const wanted = option('cases', EVERY.join(',')).split(',');
	const isFor = (kind: string, name: string) => CASES[name]?.only?.includes(kind) ?? true;
	const jobs = chosen.flatMap((kind) =>
		wanted.filter((name) => isFor(kind, name)).map((name) => ({ kind, name }))
	);
	await Promise.all(
		jobs.map(async ({ kind, name }) => {
			const one = CASES[name];
			if (!one) throw new Error(`There is no ${name}`);
			const username = `eval-${label}-${kind}-${name}`.slice(0, 60);
			await db.delete(users).where(eq(users.username, username));
			try {
				const learner = await newLearner(username, one);
				const about = [await describeLearner(learner), (await pathFor(learner)).text].join('\n\n');
				const { times = 1, write: writeOne } = kindOf(kind);
				const runs = [];
				let asked = '';
				const begun = Date.now();
				for (let run = 0; run < times; run++) {
					const result = await writeOne(learner, one, name);
					asked = result.asked ?? '';
					runs.push(times > 1 ? `[Run ${run + 1}]\n${result.written}` : result.written);
				}
				outputs.push({
					...{ kind, name, written: runs.join('\n\n') },
					given: asked ? `${about}\n\n[What it is about]\n${asked}` : about,
					...(spent.get(learner.userId) ?? { calls: 0, input: 0, output: 0 }),
					seconds: (Date.now() - begun) / 1000 / times
				});
			} catch (error) {
				console.log(`${kind} for ${name} did not finish: ${error}`);
				process.exitCode = 1;
			} finally {
				await db.delete(users).where(eq(users.username, username));
			}
		})
	);
	mkdirSync(FOLDER, { recursive: true });
	writeFileSync(fileOf(label), JSON.stringify(outputs, null, '\t'));
	for (const { kind, name, written, ...cost } of outputs)
		console.log(`\n======== ${kind}, ${name}: ${price(cost)}\n${written}`);
}

const price = ({ calls, input, output }: Pick<Output, 'calls' | 'input' | 'output'>) =>
	`${Math.round(input / calls)} in, ${Math.round(output / calls)} out a call`;

const JUDGE_SCHEMA = {
	type: 'object',
	properties: {
		verdicts: {
			type: 'array',
			items: {
				type: 'object',
				properties: {
					version: { type: 'string' },
					faults: {
						type: 'array',
						items: {
							type: 'object',
							properties: {
								criterion: { type: 'integer' },
								serious: { type: 'boolean' },
								what: { type: 'string' }
							},
							required: ['criterion', 'serious', 'what']
						}
					},
					score: { type: 'number' }
				},
				required: ['version', 'faults', 'score']
			}
		}
	},
	required: ['verdicts']
};
type Verdict = {
	version: string;
	faults: { criterion: number; serious: boolean; what: string }[];
	score: number;
};

const shuffled = <T>(items: T[]) =>
	items
		.map((item) => ({ item, place: Math.random() }))
		.sort((a, b) => a.place - b.place)
		.map(({ item }) => item);

async function judge(labels: string[]) {
	const all = labels.flatMap((label) =>
		(JSON.parse(readFileSync(fileOf(label), 'utf8')) as Output[]).map((output) => ({ ...output, label }))
	);
	const lines: { kind: string; label: string; verdict: Verdict; cost: Output }[] = [];
	const wanted = option('cases', EVERY.join(',')).split(',');
	const rounds = chosen.flatMap((kind) =>
		kindOf(kind).isLong ? wanted.map((name) => ({ kind, names: [name] })) : [{ kind, names: wanted }]
	);
	await Promise.all(
		rounds.map(async ({ kind, names }, index) => {
			const versions = names.flatMap((name) =>
				shuffled(all.filter((one) => one.kind === kind && one.name === name)).map((one, index) => ({
					...one,
					id: `${name} ${index + 1}`
				}))
			);
			if (!versions.length) return;
			const { task, criteria } = kindOf(kind);
			const { data } = await askClaude({
				user: `judge ${index}`,
				task: 'eval',
				model: option('judge', 'opus'),
				effort: 'medium',
				timeout: 10 * 60_000,
				system: `You are an experienced language teacher, a demanding editor and a native speaker of the languages in question. You get what several versions of an app have written for the same learners, and judge each by itself, strictly.

What it is: ${task}

${criteria.map((text, index) => `${index + 1}. ${text}`).join('\n')}

Give a verdict on every version of every learner, with the name of the version exactly as it stands in its heading, such as "${versions[0]?.id}".
"faults": everything that breaks one of these and would matter to a real learner, quoted, in at most 20 words. Serious: it is wrong, misleads or makes it useless. Check before you list something, and do not make up faults.
"score": from 1 to 10, with a half if needed. 5 is usable, 8 is good, 10 could not be better.`,
				prompt: versions
					.map(({ id, given, written }) =>
						[id.endsWith(' 1') && `# A learner\n${given}`, `# Version "${id}"\n${written}`]
							.filter(Boolean)
							.join('\n\n')
					)
					.join('\n\n'),
				schema: JUDGE_SCHEMA
			});
			for (const verdict of (data as { verdicts: Verdict[] }).verdicts) {
				const version = versions.find(({ id }) => id === verdict.version);
				if (version) lines.push({ kind, label: version.label, verdict, cost: version });
			}
		})
	);
	const sum = (numbers: number[]) => numbers.reduce((total, number) => total + number, 0);
	for (const kind of chosen) {
		console.log(`\n======== ${kind}`);
		for (const label of labels) {
			const these = lines.filter((line) => line.kind === kind && line.label === label);
			if (!these.length) continue;
			const faults = these.flatMap(({ verdict }) => verdict.faults);
			const cost = {
				calls: sum(these.map(({ cost }) => cost.calls)),
				input: sum(these.map(({ cost }) => cost.input)),
				output: sum(these.map(({ cost }) => cost.output))
			};
			console.log(
				`${label}: ${(sum(these.map(({ verdict }) => verdict.score)) / these.length).toFixed(1)} of 10, ${faults.filter(({ serious }) => serious).length} serious and ${faults.filter(({ serious }) => !serious).length} other faults, ${price(cost)}, ${Math.round(sum(these.map(({ cost }) => cost.seconds)) / these.length)} s`
			);
			for (const { verdict, cost } of these)
				for (const { criterion, serious, what } of verdict.faults)
					console.log(`  ${cost.name} ${verdict.score} [${criterion}${serious ? '!' : ''}] ${what}`);
		}
	}
}

const [, , what, label = ''] = process.argv;
if (what === 'write' && label) await write(label);
else if (what === 'judge' && label) await judge(label.split(','));
else console.log('write NAME [kinds…] or judge NAME,NAME [kinds…]');
await closeDb();
