// Something to listen to as Claude writes it: one JSON object on a line, first what it is, then what
// is said, then the exercises. Whatever does not hold together is left out.
import { shuffled } from '../../exercises/ask.ts';
import type { Exercise, Option, Part, Target } from '../../exercises/types.ts';
import { CLIP_FORMS, type ClipForm, type Line, type Voice } from '../../listening.ts';
import { toneIn } from '../tones.ts';
import { countOf, ORDER, type Kind, type Plan } from './plan.ts';

export type Script = {
	title: string;
	situation: string;
	form: ClipForm | null;
	lines: Line[];
	/** Questions that share their answers, so only one of them is asked. */
	questions: Question[][];
	exercises: Exercise[];
	/** Whether it has gone on to the exercises. */
	isTold: boolean;
};

const TEXT_MAX = 500;
const LINES_MAX = 80;
const text = (value: unknown, max = TEXT_MAX) =>
	typeof value === 'string' ? value.replace(/[\s\0]+/g, ' ').trim().slice(0, max).toWellFormed() : '';
const texts = (value: unknown) =>
	Array.isArray(value) ? value.map((one) => text(one)).filter(Boolean) : [];
type Data = Record<string, unknown>;

function parse(line: string): Data | null {
	try {
		const data = JSON.parse(line.trim().replace(/,$/, ''));
		return typeof data === 'object' && data !== null && !Array.isArray(data) ? data : null;
	} catch {
		return null;
	}
}

/** What is done and not said, which the voice would read out. */
const spokenOnly = (line: string) => line.replace(/\s*(\([^)]*\)|\[[^\]]*\]|\*[^*]*\*)/g, '').trim();

/** The word without the marks around it, for comparing. */
const bare = (word: string) =>
	word.normalize('NFC').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').toLocaleLowerCase();
const wordsOf = (line: string) => line.split(' ').filter(Boolean);
const count = (line: string) => wordsOf(line).filter(bare).length;
const contentWords = (line: string) =>
	(line.toLocaleLowerCase().match(/\p{N}+|[\p{L}\p{M}]{4,}/gu) ?? []) as string[];

const HAS_DIGITS = /\p{N}/u;
/** Whether the whole line can be kept in mind and written down. */
const isWritable = ({ text }: Line, least = 3) =>
	!HAS_DIGITS.test(text) && count(text) >= least && count(text) <= 12;

/**
 * The voices of the people, by name. Two women do not get the same one. A third person is not asked
 * for but joins in now and then, and must not speak as somebody else.
 */
function voicesOf(speakers: unknown) {
	const voices = new Map<string, Voice>();
	if (!Array.isArray(speakers)) return voices;
	for (const speaker of speakers.slice(0, 4)) {
		const name = text(speaker?.name, 60);
		const voice = speaker?.voice === 'man' ? 'man' : 'woman';
		if (name) voices.set(name, [...voices.values()].includes(voice) ? `other-${voice}` : voice);
	}
	return voices;
}

/**
 * Who says a line. A name that is written a little differently is still theirs, and one that was not
 * announced is somebody else: with everything given to the first one, two people would become one who talks
 * to themselves.
 */
function speakerOf(who: string, voices: Map<string, Voice>) {
	const [first = ''] = voices.keys();
	if (!who || voices.has(who)) return who || first;
	const parts = bare(who).split(' ');
	const known = [...voices.keys()].find((name) => bare(name).split(' ').some((part) => parts.includes(part)));
	if (known) return known;
	const taken = new Set(voices.values());
	// Whoever is alone so far talks to somebody who sounds different.
	const others: Voice[] = taken.has('woman') ? ['man', 'other-woman', 'other-man'] : ['woman', 'other-man', 'other-woman'];
	voices.set(who, others.find((voice) => !taken.has(voice)) ?? 'man');
	return who;
}

function readOptions({ right, wrong }: Data): Option[] | null {
	const options = [{ text: text(right), wrong: '' }];
	for (const one of Array.isArray(wrong) ? wrong.slice(0, 3) : []) {
		const [option, why] = texts(one);
		if (option && why) options.push({ text: option, wrong: why });
	}
	const different = new Set(options.map((option) => bare(option.text)));
	return options[0]?.text && options.length > 2 && different.size === options.length ? options : null;
}

type Question = Extract<Exercise, { kind: 'question' }>;

/** How much longer the right answer is than the others; people pick the long one. */
function sticksOut({ options }: Pick<Question, 'options'>) {
	const lengthOf = (isRight: boolean) =>
		Math.max(...options.flatMap(({ text, wrong }) => (isRight === !wrong ? [text.length] : [])));
	return lengthOf(true) / lengthOf(false) > 1.4;
}

/** The beginning of a word is enough, as the end changes with the sentence. */
const stemsOf = (heard: string) => new Set(contentWords(heard).map((word) => word.slice(0, 4)));
const share = (one: Set<string>, other: Set<string>) => [...one].some((word) => other.has(word));

const hear = (lines: Line[]) =>
	stemsOf(lines.map(({ text, spoken, meaning }) => `${text} ${spoken} ${meaning}`).join(' '));
const isHeard = ({ text }: Option, heard: Set<string>) => share(stemsOf(text), heard);

/** Whether somebody who has only caught a word or two would pick the right one, and no other. */
function givesAway({ options, line }: Question, lines: Line[]) {
	const [here, anywhere] = [hear(lines.slice(line, line + 1)), hear(lines)];
	return options.every((option) => isHeard(option, option.wrong ? anywhere : here) === !option.wrong);
}

/** Numbers are written in more than one way, and here nothing stands between the words. */
const CANNOT_TELL = /[\p{N}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u;

/**
 * Whether some of the answers come up and others do not, which are easily ruled out. When none does,
 * they are in other words.
 */
function isMadeUp(answers: string[], lines: Line[]) {
	const heard = new Set([...hear(lines), ...stemsOf(lines.map(({ speaker }) => speaker).join(' '))]);
	const all = answers.map(stemsOf);
	const known = all.flatMap((stems, index) => {
		const own = new Set([...stems].filter((stem) => !all.every((other) => other.has(stem))));
		return own.size && !CANNOT_TELL.test(answers[index]!) ? [share(own, heard)] : [];
	});
	return known.includes(true) && known.includes(false);
}

type Known = {
	lines: Line[];
	/** What the lines are called in the answer. */
	numbers: number[];
	/** Lines that have been shown or written down by an exercise. */
	taken: Set<number>;
} & Asker;
type Asker = {
	/** How many can-dos the unit has. */
	cans: number;
};

/** The lines in which the answers come up, always with the one that has the right one. */
function readPart(part: unknown, line: number, numbers: number[]): Part | null {
	const [from = -1, to = -1] = Array.isArray(part) ? part.map((n) => numbers.indexOf(Number(n))) : [];
	return from < 0 || to < from ? null : [Math.min(from, line), Math.max(to, line)];
}

/** Reads questions with the same three answers, of which one is asked. */
function readQuestions({ three, why, ask, part, can }: Data, { lines, numbers, cans }: Known): Question[] {
	const [answers, whys] = [texts(three), texts(why)];
	if (answers.length !== 3 || whys.length !== 3 || new Set(answers.map(bare)).size !== 3) return [];
	// A price between two streets is easy to tell.
	if (new Set(answers.map((answer) => HAS_DIGITS.test(answer))).size > 1) return [];
	if (isMadeUp(answers, lines)) return [];
	return (Array.isArray(ask) ? ask : []).flatMap((one) => {
		if (!Array.isArray(one)) return [];
		const [question, right, line] = [text(one[0]), Number(one[1]) - 1, numbers.indexOf(Number(one[2]))];
		if (!question || !answers[right] || !lines[line]) return [];
		const options = answers.map((answer, index) => ({
			text: answer,
			wrong: index === right ? '' : whys[index]!
		}));
		const target = targetOf(can, cans);
		const said = { question, options: shuffled(options), line };
		const again = readPart(part, line, numbers);
		const read: Question = { kind: 'question', target, why: '', ...said, ...(again && { part: again }) };
		return sticksOut(read) || givesAway(read, lines) ? [] : [read];
	});
}

/** Reads a question of its own, about one line, as beginners get them. */
function readQuestion(data: Data, { numbers, cans }: Known): Question[] {
	const [question, options, line] = [text(data.question), readOptions(data), numbers.indexOf(Number(data.line))];
	if (!question || !options || line < 0) return [];
	const target = targetOf(data.can, cans);
	const read: Question = { kind: 'question', target, why: '', question, options: shuffled(options), line, part: [line, line] };
	return sticksOut(read) ? [] : [read];
}

const targetOf = (can: unknown, cans: number, name = ''): Target => {
	const index = Number(can) - 1;
	return { name, ...(cans > index && index >= 0 && { can: index }) };
};

/** Reads one exercise. Null if it does not fit the script. */
function readExercise(data: Data, { lines, numbers, taken, cans }: Known): Exercise | null {
	const at = (number: unknown) => {
		const place = numbers.indexOf(Number(number));
		const line = lines[place];
		return line ? { place, line } : null;
	};
	const target = (name = '') => targetOf(data.can, cans, name);
	/** For what shows or has written down a line: each of them needs one that was not seen before. */
	const take = (number: unknown) => {
		const found = at(number);
		if (!found || taken.has(found.place)) return null;
		return { ...found, words: wordsOf(found.line.text) };
	};
	const sizeAt = (number: number) => count(at(number)?.line.text ?? '');
	const placesOf = (words: string[], wanted: string[]) =>
		wanted.map((word) => words.findIndex((one) => bare(one) !== '' && bare(one) === bare(word)));

	if ('missing' in data) {
		const found = take(data.missing);
		if (!found || HAS_DIGITS.test(found.line.text)) return null;
		const { words, place: line } = found;
		const gaps = [...new Set(placesOf(words, texts(data.words)).filter((place) => place >= 0))]
			.sort((a, b) => a - b)
			.filter((place, index, all) => place !== (all[index - 1] ?? -2) + 1);
		if (!gaps.length || gaps.length * 2 > words.length) return null;
		const right = gaps.map((place) => bare(words[place]!));
		const here = new Set(words.map(bare));
		const decoys = texts(data.decoys).map(bare).filter((word) => word && !here.has(word));
		if (!decoys.length) return null;
		taken.add(line);
		const options = shuffled([...new Set([...right, ...decoys])]);
		return { kind: 'missing', target: target(right.join(', ')), why: '', line, words, gaps, options };
	}
	if ('dictation' in data) {
		// A line that is too long is asked for now and then, but there is always a shorter one.
		const middle = numbers.slice(1, -1).toSorted((a, b) => sizeAt(b) - sizeAt(a));
		const found = [data.dictation, ...middle].map(take).find((one) => one && isWritable(one.line));
		if (!found) return null;
		const { line, place } = found;
		const length = count(line.text);
		taken.add(place);
		const also = data.dictation === numbers[place] ? texts(data.also) : [];
		const others = [line.spoken, ...also].filter(
			(other) => other && Math.abs(count(other) - length) <= 2
		);
		const accepted = [...new Set([line.text, ...others])];
		const tiles = tilesFor(line, lines);
		return { kind: 'dictation', target: target(), why: '', line: place, accepted, tiles };
	}
	if ('spot' in data) {
		const found = take(data.spot);
		if (!found) return null;
		const { words: heard, place: line } = found;
		const words = wordsOf(spokenOnly(text(data.shown)));
		const isChanged = (place: number) => bare(words[place]!) !== bare(heard[place] ?? '');
		const changed = [...words.keys()].filter(isChanged);
		if (words.length !== heard.length || !changed.length || changed.length > 3) return null;
		taken.add(line);
		const said = changed.map((place) => bare(heard[place]!));
		return { kind: 'spot', target: target(), why: '', line, words, changed, said };
	}
	if ('details' in data) {
		const fields = (Array.isArray(data.details) ? data.details : []).flatMap((field) => {
			if (!Array.isArray(field)) return [];
			const [label, found, accepted] = [text(field[0], 60), at(field[1]), texts(field[2])];
			const heard = ` ${wordsOf(`${found?.line.text} ${found?.line.spoken}`).map(bare).join(' ')} `;
			// Otherwise the line, or the answer, is another one.
			const isSaid = accepted.some((one) => heard.includes(` ${wordsOf(one).map(bare).join(' ')} `));
			return label && found && isSaid ? [{ label, accepted, line: found.place }] : [];
		});
		if (fields.length < 2) return null;
		return { kind: 'details', target: target(), why: '', fields: fields.slice(0, 6) };
	}
	if ('reply' in data) {
		const [situation, options, found] = [text(data.situation), readOptions(data), at(data.reply)];
		// What comes after any other line has been heard.
		if (!situation || !options || found?.place !== lines.length - 1) return null;
		const said = { situation, lines: [], options: shuffled(options), line: found.place };
		return { kind: 'reply', target: target(), why: text(data.why), ...said };
	}
	return null;
}

/** Reads what has been written so far. */
export function readScript(written: string, asker: Asker): Script {
	const script: Script = {
		...{ title: '', situation: '', form: null, lines: [], questions: [], exercises: [], isTold: false }
	};
	let voices = new Map<string, Voice>();
	const known: Known = { lines: script.lines, numbers: [], taken: new Set(), ...asker };
	for (const line of written.split('\n')) {
		const data = parse(line);
		if (!data) continue;
		if ('title' in data && !script.title) {
			script.title = text(data.title, 120);
			script.situation = text(data.situation, 300);
			script.form = CLIP_FORMS.find((form) => form === data.form) ?? null;
			voices = voicesOf(data.speakers);
		} else if ('n' in data && !script.isTold && script.lines.length < LINES_MAX) {
			const said = spokenOnly(text(data.text));
			if (!bare(said)) continue;
			const speaker = speakerOf(text(data.who, 60), voices);
			const spoken = spokenOnly(text(data.spoken));
			known.numbers.push(Number(data.n));
			const meaning = text(data.meaning);
			const tone = toneIn(text(data.tone));
			script.lines.push({
				...{ speaker, voice: voices.get(speaker) ?? 'woman', text: said },
				// Either is now and then only the line again.
				...{ spoken: spoken === said ? '' : spoken, meaning: meaning === said ? '' : meaning },
				...(tone && { tone })
			});
		} else if (script.lines.length) {
			script.isTold = true;
			if ('three' in data) {
				script.questions.push(readQuestions(data, known));
				continue;
			}
			if ('question' in data) {
				script.questions.push(readQuestion(data, known));
				continue;
			}
			const exercise = readExercise(data, known);
			if (exercise) script.exercises.push(exercise);
		}
	}
	return script;
}

/** The words of a line to pick from, without what tells their order, and a few that sound like them. */
function tilesFor(line: Line, lines: Line[]) {
	const right = wordsOf(line.text).map(bare).filter(Boolean);
	return shuffled([...right, ...gapsIn(line, lines).decoys]);
}

/** How many letters two words begin and end with together. */
const alike = (one: string, other: string) => {
	const shorter = Math.min(one.length, other.length);
	const same = (at: (index: number) => boolean) => {
		let length = 0;
		while (length < shorter && at(length)) length++;
		return length;
	};
	const start = same((index) => one[index] === other[index]);
	const end = same((index) => one.at(-1 - index) === other.at(-1 - index));
	return Math.min(start + end, shorter) - Math.abs(one.length - other.length);
};
const GAPS = 2;
/** Names begin like this; so does the first word, which is no loss. */
const IS_CAPITAL = /^\p{Lu}/u;

/** Gaps in a line, with the words of the recording that look most like what is missing. */
function gapsIn(line: Line, lines: Line[]) {
	const words = wordsOf(line.text).map(bare);
	const all = lines.flatMap(({ text }) => wordsOf(text)).filter((word) => !IS_CAPITAL.test(word));
	const others = [...new Set(all.map(bare))].filter(
		(word) => word.length > 1 && !HAS_DIGITS.test(word) && !words.includes(word)
	);
	const found = wordsOf(line.text)
		.map((word, place) => ({ word: IS_CAPITAL.test(word) ? '' : bare(word), place }))
		.filter(({ word }) => word.length > 2)
		.map(({ word, place }) => {
			const decoy = others.toSorted((a, b) => alike(b, word) - alike(a, word))[0] ?? '';
			return { word, place, decoy, fit: alike(decoy, word) };
		})
		.filter(({ fit }) => fit > 0)
		.sort((a, b) => b.fit - a.fit);
	const gaps: typeof found = [];
	for (const one of found)
		if (gaps.length < GAPS && gaps.every(({ place }) => Math.abs(place - one.place) > 1)) gaps.push(one);
	return { words: gaps.map(({ word }) => word), decoys: gaps.map(({ decoy }) => decoy) };
}

/** Whether one of two questions helps with the other: it says the answer, or has the same ones. */
function helpsWith(one: Question, other: Question, speakers: Set<string>) {
	const tells = ({ question }: Question, { options }: Question) => {
		const asked = stemsOf(question);
		// Every question is about the speakers.
		const isSaid = ({ text }: Option) =>
			share(new Set([...stemsOf(text)].filter((word) => !speakers.has(word))), asked);
		return options.every((option) => isSaid(option) === !option.wrong);
	};
	const answers = new Set(other.options.map(({ text }) => bare(text)));
	const same = one.options.filter(({ text }) => answers.has(bare(text)));
	return same.length > 1 || tells(one, other) || tells(other, one);
}

/** One question of each three, at random, or the last thing said would always be the answer. */
function pick({ lines, questions }: Script, count: number) {
	const speakers = stemsOf(lines.map(({ speaker }) => speaker).join(' '));
	const picked: Question[] = [];
	for (const three of questions) {
		const isFair = (one: Question) => !picked.some((other) => helpsWith(one, other, speakers));
		const question = shuffled(three).find(isFair);
		if (question && picked.length < count) picked.push(question);
	}
	return picked;
}

/**
 * The exercises for the learner: some of the questions, and where anything is missing, lines to write
 * down or fill in, which can be made from the script alone. `isNew`: a line with a word that a beginner has
 * never been shown. They see it with its meaning before they hear it, and are not asked to write it down.
 */
export function complete(script: Script, plan: Plan, isNew = (_: Line) => false): Exercise[] {
	const { lines } = script;
	const canBeWritten = (one: Exercise) => {
		if (one.kind !== 'missing' && one.kind !== 'dictation') return true;
		const line = lines[one.line];
		const options = one.kind === 'missing' ? one.options : [];
		return Boolean(line) && !isNew(line!) && !options.some((text) => isNew({ ...line!, text }));
	};
	// Now and then there is more than was asked for.
	const exercises = script.exercises.filter(
		({ kind }, index, all) =>
			all.slice(0, index).filter((one) => one.kind === kind).length < (plan.exercises[kind as Kind] ?? 0)
	).filter(canBeWritten);
	const total = countOf(plan);
	const count = Math.max(plan.exercises.question ?? 0, total - exercises.length);
	const chosen: Exercise[] = [...pick(script, count), ...exercises];

	const shown = exercises.flatMap((one) =>
		one.kind === 'missing' || one.kind === 'dictation' || one.kind === 'spot' ? [one.line] : []
	);
	const numbers = lines.map((_, index) => index);
	const known: Known = { lines, numbers, taken: new Set(shown), cans: 0 };
	const kinds = (['dictation', 'missing'] as const).filter((kind) => plan.exercises[kind]);
	const writable = numbers.slice(1, -1).filter((place) => isWritable(lines[place]!, plan.leastWords));
	const free = shuffled(writable.filter((place) => !isNew(lines[place]!)));
	for (const [index, place] of free.entries()) {
		const kind = kinds[index % kinds.length];
		if (chosen.length >= total || !kind) break;
		const data = kind === 'missing' ? gapsIn(lines[place]!, lines) : {};
		const made = readExercise({ ...data, [kind]: place }, known);
		if (made && canBeWritten(made)) chosen.push(made);
	}
	// One question about a whole recording is too little. A word of a line they have seen can still be picked.
	for (const place of shuffled(writable)) {
		if (chosen.length >= total / 2 || !kinds.includes('missing')) break;
		const made = readExercise({ ...gapsIn(lines[place]!, lines), missing: place }, known);
		if (made) chosen.push(made);
	}
	const rank = ({ kind }: Exercise) => ORDER.findIndex((one) => one === kind);
	return chosen.toSorted((a, b) => rank(a) - rank(b));
}
