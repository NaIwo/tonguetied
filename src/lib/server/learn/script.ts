// A guided lesson as Claude writes it, one JSON object after the other, made into parts and exercises.
// Whatever does not hold together is left out, and above all: a question never has a word in it that was
// not shown before.
import { shuffled } from '../../exercises/ask.ts';
import { isSame, wordsOf } from '../../exercises/compare.ts';
import type { AnswerMode, Exercise, Target } from '../../exercises/types.ts';
import type { Example, GuideLine, GuidePart, GuideRule, Phrase } from '../../learn.ts';
import { readExercise, readObjects } from '../practice/written.ts';

type Asker = {
	language: string;
	mode: AnswerMode;
	/** What they are called. */
	name: string;
	/** How many can-dos the unit has. */
	cans: number;
	/** What they know from before. */
	known: string[];
};
/** A part and the questions about it. */
export type Stage = { part: GuidePart; exercises: Exercise[] };
export type GuideScript = {
	stages: Stage[];
	/** How many questions were left out. */
	dropped: number;
	/** Words that are in the talk and were not shown before it. */
	unshown: string[];
};

const TEXT_MAX = 400;
const PHRASE_MAX = 120;
const AT_ONCE = 4;
const OTHERS = 2;
/** So many new words in the talk are told by the translation next to them. With more, it is another lesson. */
const UNSHOWN_MAX = 3;

type Written = Record<string, unknown>;
const text = (value: unknown, max = TEXT_MAX) => {
	if (typeof value !== 'string') return '';
	const clean = value.replace(/[\s\0]+/g, ' ').trim();
	return clean.length > max ? '' : clean.toWellFormed();
};
const texts = (value: unknown, max = PHRASE_MAX) =>
	(Array.isArray(value) ? value : [value]).flatMap((one) => text(one, max) || []);
/** "**Come stai?**." has one sign too many. */
const oneStop = (text: string) => text.replace(/([?!…](?:\*\*)?|\.\*\*)\.(?!\.)/g, '$1');
const hasWord = (text: string) => /[\p{L}\p{N}]/u.test(text);

/** Without what a sentence ends with, as "Cześć!" and "Cześć" mean the same. */
const bare = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, '').trim();
const meansSame = (one: string, other: string) => {
	const [a, b] = [bare(one), bare(other)];
	return a === b || a.includes(b) || b.includes(a);
};

/** A phrase to look at again. */
const shownAgain = ({ text, means }: Example) => `> **${text}** ${means}`;
const explained = (phrase: Phrase) => [shownAgain(phrase), phrase.when].filter(Boolean).join('\n\n');
const named = ({ text, means }: Example) => `**${text}** ${means}`;

/** Sees which words have been shown. A name is written with a capital letter and needs no translation. */
class Shown {
	#words = new Set<string>();
	#kept = new Set<string>();
	#language: string;
	constructor(language: string, known: string[]) {
		this.#language = language;
		this.add(...known);
	}
	add(...some: string[]) {
		for (const one of some)
			for (const word of wordsOf(one.replace(/[*_]+/g, ' '), this.#language)) this.#words.add(word);
	}
	/** From here on it can go back. */
	keep() {
		this.#kept = new Set(this.#words);
	}
	goBack() {
		this.#words = new Set(this.#kept);
	}
	/** The words of a text nobody has seen yet. */
	missing(text: string) {
		const names = this.#language === 'de' ? [] : [...text.matchAll(/(?<=[\p{L}\p{N},;] ?\s)\p{Lu}[\p{L}’']+/gu)];
		const free = new Set(names.flatMap(([name]) => wordsOf(name, this.#language)));
		return wordsOf(text, this.#language).filter((word) => !this.#words.has(word) && !free.has(word));
	}
	has = (text: string) => !this.missing(text).length;
}

/** "What does it mean?", with what the other phrases mean. Null while there is only one. */
export function askMeaning(phrase: Phrase, all: Phrase[]): Exercise | null {
	const others = shuffled(all.filter((one) => one !== phrase && !meansSame(one.means, phrase.means)));
	const wrong = others
		.filter((one, index) => others.findIndex((other) => meansSame(one.means, other.means)) === index)
		.slice(0, OTHERS)
		.map((one) => ({ text: one.means, wrong: named(one) }));
	if (!wrong.length) return null;
	return {
		...{ kind: 'question', target: targetOf(phrase), why: explained(phrase), isPhrase: true, line: 0 },
		question: phrase.text,
		options: shuffled([{ text: phrase.means, wrong: '' }, ...wrong])
	};
}

const targetOf = ({ text, can }: Phrase): Target => ({ name: text, ...(can !== undefined && { can }) });

export function readGuide(written: string, { language, mode, name, cans, known }: Asker): GuideScript {
	const stages: Stage[] = [];
	const shown = new Shown(language, [name, ...known]);
	const phrases: Phrase[] = [];
	const rules: GuideRule[] = [];
	/** Whom they talk with. */
	let partner = '';
	let dropped = 0;
	const unshown = new Set<string>();
	/** Somebody in the talk asks what has been asked. */
	let isOdd = false;
	/** Which phrases have been asked for. */
	const asked = new Set<Phrase>();

	const last = () => stages.at(-1);
	const find = (said: string) => phrases.find((one) => isSame(one.text, said, language));
	const add = (exercise: Exercise | null) => {
		const stage = last();
		if (!exercise || !stage) return void dropped++;
		stage.exercises.push({ ...exercise, stage: stages.length - 1 });
	};
	const canOf = (value: unknown) =>
		typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= cans ? { can: value - 1 } : {};
	/** What nobody has asked about yet. The first questions of a part, as they are the easiest. */
	const close = () => {
		const stage = last();
		if (stage?.part.is !== 'phrases') return;
		const group = stage.part.phrases;
		const open = group.filter((one) => !asked.has(one));
		const meanings = (open.length ? open : group.slice(0, 1)).flatMap((one) => askMeaning(one, phrases) ?? []);
		stage.exercises.unshift(...meanings.map((one) => ({ ...one, stage: stages.length - 1 })));
	};

	const READERS: Record<string, (from: Written) => void> = {
		phrase(from) {
			const phrase: Phrase = {
				...{ text: text(from.text, PHRASE_MAX), means: text(from.means, PHRASE_MAX), when: text(from.when) },
				...canOf(from.can)
			};
			if (!hasWord(phrase.text) || !hasWord(phrase.means) || find(phrase.text) || rules.length) return;
			const stage = last();
			if (stage?.part.is === 'phrases' && !stage.exercises.length && stage.part.phrases.length < AT_ONCE)
				stage.part.phrases.push(phrase);
			else {
				close();
				stages.push({ part: { is: 'phrases', phrases: [phrase] }, exercises: [] });
			}
			phrases.push(phrase);
			shown.add(phrase.text);
		},

		ask(from) {
			const right = find(text(from.right, PHRASE_MAX));
			const wrong = texts(from.wrong).flatMap((one) => find(one) ?? []).filter((one) => one !== right);
			const situation = text(from.ask);
			const part = last()?.part.is;
			if (!part || part === 'talk' || !right || !wrong.length || !situation) return void dropped++;
			asked.add(right);
			add({
				...{ kind: 'reply', target: targetOf(right), why: explained(right), situation, lines: [] },
				options: shuffled([
					{ text: right.text, wrong: '' },
					...[...new Set(wrong)].slice(0, OTHERS).map((one) => ({ text: one.text, wrong: named(one) }))
				])
			});
		},

		rule(from) {
			const [title, body, context] = [text(from.title, PHRASE_MAX), oneStop(text(from.text)), oneStop(text(from.context))];
			if (!title || !body || rules.length || !phrases.length) return;
			const rows = Array.isArray(from.table) ? from.table.filter((row) => Array.isArray(row)) : [];
			const table = rows.map((row) => row.map((cell: unknown) => text(cell, PHRASE_MAX).replace(/(?<!\.)\.(\**)$/, '$1')));
			const width = table[0]?.length ?? 0;
			const isTable = table.length > 1 && width > 1 && table.every((row) => row.length === width);
			const examples = (Array.isArray(from.examples) ? from.examples : []).flatMap((one): Example[] => {
				const [said, means] = Array.isArray(one) ? texts(one) : [];
				return said && means && hasWord(said) ? [{ text: said.replaceAll('**', ''), means }] : [];
			});
			// What stands in the table already says nothing more.
			const inTable = new Set(isTable ? table.flat().map(bare) : []);
			const more = examples.filter((one) => !inTable.has(bare(one.text)));
			const rule = { title, ...(context && { context }), text: body, table: isTable ? table : [], examples: more, trap: oneStop(text(from.trap)) };
			rules.push(rule);
			close();
			stages.push({ part: { is: 'rule', rule }, exercises: [] });
			for (const [bold] of body.matchAll(/\*\*(.+?)\*\*/g)) shown.add(bold);
			shown.add(...rule.table.slice(1).flat(), ...examples.map((one) => one.text));
		},

		gap(from) {
			const right = text(from.right, PHRASE_MAX);
			const wrong = texts(from.wrong).filter(shown.has);
			const sentence = text(from.sentence).replaceAll('**', '');
			const isKnown = shown.has(`${sentence.replace(/_{2,}/, ' ')} ${right}`);
			if (last()?.part.is === 'phrases' || !isKnown) return void dropped++;
			add(readSentence({ ...from, kind: 'gap', sentence, right, wrong, cue: '' }));
		},

		build(from) {
			const right = text(from.right).replaceAll('**', '');
			// Two sentences are no order to find.
			if (last()?.part.is === 'phrases' || !shown.has(right) || /[.!?…]\s+\S/.test(right)) return void dropped++;
			add(readSentence({ ...from, kind: 'build', right, extra: [] }));
		},

		talk(from) {
			const [where, other] = [text(from.where), text(from.with, PHRASE_MAX)];
			if (!other || !phrases.length) return;
			// Another one, as nobody could have followed the first.
			if (last()?.part.is === 'talk') {
				if (unshown.size <= UNSHOWN_MAX && !isOdd) return;
				stages.pop();
				isOdd = false;
				unshown.clear();
				shown.goBack();
			}
			close();
			shown.keep();
			shown.add(other);
			partner = other;
			const voice = from.voice === 'man' ? 'man' : 'woman';
			stages.push({ part: { is: 'talk', where, you: name, voice, lines: [] }, exercises: [] });
		},

		line(from) {
			const part = last()?.part;
			const line: GuideLine = {
				who: from.me === true ? name : partner,
				...{ text: text(from.text).replaceAll('**', ''), means: text(from.means) }
			};
			if (part?.is !== 'talk' || !hasWord(line.text) || !line.means) return;
			// Nobody asks the same thing twice, whoever of them it is.
			if (/\?$/.test(line.text) && part.lines.some(({ text }) => isSame(text, line.text, language))) isOdd = true;
			for (const word of shown.missing(line.text)) unshown.add(word);
			part.lines.push(line);
			// From now on it was there to be read, with what it means.
			shown.add(line.text);
		},

		next(from) {
			const part = last()?.part;
			if (part?.is !== 'talk') return void dropped++;
			const at = typeof from.line === 'number' ? from.line - 1 : -1;
			const line = part.lines[at];
			const wrong = texts(from.wrong).filter((one) => shown.has(one) && !isSame(one, line?.text ?? '', language));
			if (!line || at < 1 || line.who !== part.you || !wrong.length) return void dropped++;
			const before = part.lines[at - 1]!;
			const meaningOf = (said: string) =>
				find(said)?.means ?? part.lines.find((one) => isSame(one.text, said, language))?.means ?? '';
			add({
				...{ kind: 'reply', target: { name: line.text }, why: `${shownAgain(before)}\n${shownAgain(line)}` },
				situation: part.where,
				lines: part.lines.slice(0, at).map(({ who, text }) => ({ speaker: who === part.you ? 'You' : who, text })),
				options: shuffled([
					{ text: line.text, wrong: '' },
					...wrong.slice(0, OTHERS).map((one) => ({ text: one, wrong: named({ text: one, means: meaningOf(one) }) }))
				])
			});
		}
	};
	const readSentence = (from: Written) =>
		readExercise({ ...from, meaning: from.means, target: rules[0]?.title ?? '' }, mode, language, {
			cans: Array.from({ length: cans }, (_, can) => ({ can })),
			mistakes: []
		});

	for (const object of readObjects(written)) {
		const from = object as Written;
		if (typeof from.is === 'string' && Object.hasOwn(READERS, from.is)) READERS[from.is]!(from);
	}
	close();
	return { stages: whole(stages), dropped, unshown: [...unshown] };

	/** Without a talk that nobody could follow, and with everything asked where it is asked. */
	function whole(stages: Stage[]) {
		return stages.filter(
			({ part }) => part.is !== 'talk' || (part.lines.length > 1 && unshown.size <= UNSHOWN_MAX && !isOdd)
		);
	}
}
