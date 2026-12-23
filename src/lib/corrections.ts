/** What to do about mistakes in a lesson. What is held back shows at its end. */
export const IN_WRITING = ['all', 'matters', 'end'] as const;
export type InWriting = (typeof IN_WRITING)[number];
export const IN_WRITING_NAMES: Record<InWriting, string> = {
	all: 'All',
	matters: 'What matters',
	end: 'At the end'
};

/** Which mistakes the teacher talks about when they talk to each other. */
export const ALOUD = ['all', 'matters', 'never'] as const;
export type Aloud = (typeof ALOUD)[number];
export const ALOUD_NAMES: Record<Aloud, string> = {
	all: 'All',
	matters: 'What matters',
	never: 'None'
};

export type Correction = { wrong: string; right: string; why: string };
/** A piece of a message; with `right`, it is a mistake. One of the two may be empty: a word too few or too many. */
export type Segment = { text: string; right?: string };

type Place = { start: number; end: number; right: string };

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const NO_SPACES = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u;
const same = (a: Correction, b: Correction) => a.wrong.toLowerCase() === b.wrong.toLowerCase();

/** Only whole words: "la" is not a part of "Hola". */
function placesOf(text: string, wrong: string) {
	const word = '[\\p{L}\\p{M}\\p{N}]';
	const pattern = NO_SPACES.test(wrong)
		? escape(wrong)
		: `(?<!${word})${escape(wrong)}(?!${word})`;
	return [...text.matchAll(new RegExp(pattern, 'giu'))].map(({ index }) => index);
}

/** Leaves out the words that stay as they are: in "a la dos" only "la" is wrong. */
function narrow(start: number, wrong: string, right: string): Place {
	const [from, to] = [wrong.split(' '), right.split(' ')];
	while (from.length > 1 && to.length > 1 && from[0] === to[0]) {
		start += `${from.shift()} `.length;
		to.shift();
	}
	while (from.length > 1 && to.length > 1 && from.at(-1) === to.at(-1)) {
		from.pop();
		to.pop();
	}
	return { start, end: start + from.join(' ').length, right: to.join(' ') };
}

/** Splits a message at its mistakes. Corrections without a certain place in it come back as `rest`. */
export function markMistakes(text: string, corrections: Correction[]) {
	const taken: { start: number; end: number }[] = [];
	const places = new Map<Correction, Place>();
	// A longer one first, so that a shorter one does not take a word of it.
	for (const correction of corrections.toSorted((a, b) => b.wrong.length - a.wrong.length)) {
		const { wrong, right } = correction;
		const free = placesOf(text, wrong).filter(
			(start) => !taken.some((other) => start < other.end && other.start < start + wrong.length)
		);
		const left = corrections.filter((other) => same(other, correction) && !places.has(other));
		const [start] = free;
		// A single word may be right in one place and wrong in another. Better none than the wrong one.
		if (start === undefined || (!wrong.includes(' ') && free.length > left.length)) continue;
		taken.push({ start, end: start + wrong.length });
		// The spelling of the message, so that only what differs in the correction counts.
		places.set(correction, narrow(start, text.slice(start, start + wrong.length), right));
	}

	const segments: Segment[] = [];
	let from = 0;
	for (const { start, end, right } of [...places.values()].sort((a, b) => a.start - b.start)) {
		if (start > from) segments.push({ text: text.slice(from, start) });
		segments.push({ text: text.slice(start, end), right });
		from = end;
	}
	if (from < text.length) segments.push({ text: text.slice(from) });
	return { segments, rest: corrections.filter((correction) => !places.has(correction)) };
}
