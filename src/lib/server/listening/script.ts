// Something to listen to as Claude writes it: one JSON object on a line, first what it is, then what
// is said, then the exercises. Whatever does not hold together is left out.
import { shuffled } from '../../exercises/ask.ts';
import type { Exercise, Option, Target } from '../../exercises/types.ts';
import { CLIP_FORMS, type ClipForm, type Line, type Voice } from '../../listening.ts';
import { ORDER } from './plan.ts';

export type Script = {
	title: string;
	situation: string;
	form: ClipForm | null;
	lines: Line[];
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
const isWritable = ({ text }: Line) => !HAS_DIGITS.test(text) && count(text) >= 4 && count(text) <= 12;

/** The voices of the people, by name. Two women do not get the same one. */
function voicesOf(speakers: unknown) {
	const voices = new Map<string, Voice>();
	if (!Array.isArray(speakers)) return voices;
	for (const speaker of speakers.slice(0, 2)) {
		const name = text(speaker?.name, 60);
		const voice = speaker?.voice === 'man' ? 'man' : 'woman';
		if (name) voices.set(name, [...voices.values()].includes(voice) ? `other-${voice}` : voice);
	}
	return voices;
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

/** Whether somebody who has only caught a word or two would pick the right one, and no other. */
function givesAway([right, ...wrong]: Option[], line: Line, lines: Line[]) {
	const hear = (heard: Line[]) => new Set(heard.flatMap((one) => contentWords(`${one.text} ${one.spoken}`)));
	const [here, anywhere] = [hear([line]), hear(lines)];
	const isHeard = (option: Option | undefined, words: Set<string>) =>
		contentWords(option?.text ?? '').some((word) => words.has(word));
	return isHeard(right, here) && !wrong.some((option) => isHeard(option, anywhere));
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
	/** Whether the questions are in the language of the recording, so that words can be recognised. */
	isSameLanguage: boolean;
};

/** Reads one exercise. Null if it does not fit the script. */
function readExercise(data: Data, { lines, numbers, taken, cans, isSameLanguage }: Known): Exercise | null {
	const at = (number: unknown) => {
		const place = numbers.indexOf(Number(number));
		const line = lines[place];
		return line ? { place, line } : null;
	};
	const can = Number(data.can) - 1;
	const target = (name = ''): Target => ({ name, ...(cans > can && can >= 0 && { can }) });
	/** For what shows or has written down a line: each of them needs one that was not seen before. */
	const take = (number: unknown) => {
		const found = at(number);
		if (!found || taken.has(found.place)) return null;
		return { ...found, words: wordsOf(found.line.text) };
	};
	const sizeAt = (number: number) => count(at(number)?.line.text ?? '');
	const placesOf = (words: string[], wanted: string[]) =>
		wanted.map((word) => words.findIndex((one) => bare(one) !== '' && bare(one) === bare(word)));

	if ('question' in data) {
		const [question, options, found] = [text(data.question), readOptions(data), at(data.line)];
		if (!question || !options || !found) return null;
		if (isSameLanguage && givesAway(options, found.line, lines)) return null;
		const { place: line } = found;
		return { kind: 'question', target: target(), why: '', question, options: shuffled(options), line };
	}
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
		return { kind: 'dictation', target: target(), why: '', line: place, accepted };
	}
	if ('spot' in data) {
		const found = take(data.spot);
		if (!found) return null;
		const { words: heard, place: line } = found;
		const words = wordsOf(spokenOnly(text(data.shown)));
		const changed = words.flatMap((word, index) => (bare(word) === bare(heard[index] ?? '') ? [] : [index]));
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
		...{ title: '', situation: '', form: null, lines: [], exercises: [], isTold: false }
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
			const [first = ''] = voices.keys();
			const who = text(data.who, 60);
			const speaker = voices.has(who) ? who : first;
			const spoken = spokenOnly(text(data.spoken));
			known.numbers.push(Number(data.n));
			const meaning = text(data.meaning);
			script.lines.push({
				...{ speaker, voice: voices.get(speaker) ?? 'woman', text: said },
				// Either is now and then only the line again.
				...{ spoken: spoken === said ? '' : spoken, meaning: meaning === said ? '' : meaning }
			});
		} else if (script.lines.length) {
			script.isTold = true;
			const exercise = readExercise(data, known);
			if (exercise) script.exercises.push(exercise);
		}
	}
	const rank = ({ kind }: Exercise) => ORDER.findIndex((one) => one === kind);
	script.exercises.sort((a, b) => rank(a) - rank(b));
	return script;
}
