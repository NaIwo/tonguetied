// A guided lesson, which is the first step of a topic: a few phrases, the rule behind them and a short
// talk made of them, each shown first and asked about right after that. See server/learn/.
import type { Result } from './exercises/types.ts';
import type { Voice } from './listening.ts';

/** Something to say, what it means, and what else there is to know about it. */
export type Phrase = {
	text: string;
	/** In their own language. */
	means: string;
	/** To whom one says it, and when, in the language of explanations. */
	when: string;
	/** The place of a can-do in the unit. */
	can?: number;
};
export type Example = Pick<Phrase, 'text' | 'means'>;
export type GuideRule = {
	title: string;
	/** Who says it to whom, and when. Not there in older ones. */
	context?: string;
	text: string;
	/** Forms next to each other, with a header in the first row. Or empty. */
	table: string[][];
	examples: Example[];
	/** What somebody who speaks their language would get wrong. Or empty. */
	trap: string;
};
export type GuideLine = Example & { who: string };

/** What is shown at once. The exercises after it carry its place as their `stage`. */
export type GuidePart =
	| { is: 'phrases'; phrases: Phrase[] }
	| { is: 'rule'; rule: GuideRule }
	/** `you` is the one they are, and `voice` that of the other one. */
	| { is: 'talk'; where: string; you: string; voice: Voice; lines: GuideLine[] };

/** Where somebody is in a lesson. */
export type GuidePlace =
	/** It is shown to them. */
	| { at: 'part'; part: number }
	/** They are asked about it. */
	| { at: 'question'; part: number; number: number }
	/** The rest is still being written. */
	| { at: 'wait' }
	| { at: 'end' };

type Asked = { number: number; stage: number; isAgain: boolean; result: Result | null };

/**
 * What comes next. `seen`: how many parts they have gone on from. What went wrong comes back once, right
 * at the end of its part, and not when everything else is over.
 */
export function placeIn(parts: number, seen: number, asked: Asked[], isWhole: boolean): GuidePlace {
	for (let part = 0; part < Math.min(seen, parts); part++) {
		const open = asked.filter(({ stage, result }) => stage === part && !result);
		const next = open.find(({ isAgain }) => !isAgain) ?? open[0];
		if (next) return { at: 'question', part, number: next.number };
	}
	if (seen < parts) return { at: 'part', part: seen };
	return { at: isWhole ? 'end' : 'wait' };
}

/** How much of it is behind them, from 0 to 1. Every part counts as one more question. */
export function shareOf(parts: number, seen: number, asked: Asked[]) {
	const own = asked.filter(({ isAgain }) => !isAgain);
	const all = parts + own.length;
	return all ? (Math.min(seen, parts) + own.filter(({ result }) => result).length) / all : 0;
}

/** All there is to say in it, in the order in which it was shown. */
export const phrasesOf = (parts: GuidePart[]) =>
	parts.flatMap((part) => (part.is === 'phrases' ? part.phrases : []));

const boldIn = (text: string) => [...text.matchAll(/\*\*(.+?)\*\*/g)].flatMap(([, bold = '']) => bold);
/** What a rule shows of the language, without what somebody would get wrong. */
export function formsOf({ text, table, examples }: GuideRule) {
	const cells = table.slice(1).flat();
	const bold = cells.flatMap(boldIn);
	return [...boldIn(text), ...(bold.length ? bold : cells), ...examples.map((one) => one.text.replaceAll('**', ''))];
}

/** So long it takes to look at one part, and to answer one question about it. In minutes. */
const EACH_PART = 0.6;
const EACH_QUESTION = 0.3;
/** What there usually is, as long as nobody knows. */
const USUAL = { parts: 5, questions: 12 };
export const minutesToLearn = (parts = USUAL.parts, questions = USUAL.questions) =>
	Math.max(1, Math.round(parts * EACH_PART + questions * EACH_QUESTION));
