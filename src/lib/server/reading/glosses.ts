// What words mean, as Claude writes it: "se dio cuenta | darse cuenta | zorientować się | …",
// one on a line, so that the first ones can be used while the rest is being written.
import type { Gloss } from '../../reading.ts';
import { TERM_MAX, TEXT_MAX } from '../../words.ts';
import { isNothing } from '../words/drafts.ts';

/** `isUsual`: it means the same in any other sentence. */
export type Explained = Gloss & { isUsual?: true };

const LETTER = /[\p{L}\p{M}\p{N}]/u;
/** Written without spaces, so that any place can be the beginning of a word. */
const DENSE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u;

const isEdge = (inside = '', outside = '') =>
	!LETTER.test(inside) || !LETTER.test(outside) || DENSE.test(inside);

const isWhole = (body: string, text: string, at: number) =>
	isEdge(text[0], body[at - 1]) && isEdge(text.at(-1), body[at + text.length]);

/** Where the text stands in the body as whole words, looking from a place on. Or -1. */
export function locate(body: string, text: string, from = 0) {
	let at = body.indexOf(text, from);
	while (at >= 0 && !isWhole(body, text, at)) at = body.indexOf(text, at + 1);
	return at;
}

/**
 * The occurrence closest to a place, as Claude does not keep to the order of the words in a
 * sentence. If a word comes again with another meaning, it is about another place.
 */
function locateNear(body: string, text: string, place: number, taken: Set<string>) {
	let best = -1;
	for (let at = locate(body, text); at >= 0; at = locate(body, text, at + 1)) {
		if (taken.has(`${at} ${text.length}`)) continue;
		if (best < 0 || Math.abs(at - place) <= Math.abs(best - place)) best = at;
		if (at > place) break;
	}
	return best;
}

const line = (text: string, length: number) =>
	text.replace(/\s+/g, ' ').trim().slice(0, length).toWellFormed();

function readLine(written: string): Omit<Explained, 'start'> | null {
	const [text = '', base = '', meaning = '', note = '', other = ''] = written.split('|').map((part) => part.trim());
	if (!LETTER.test(text) || !LETTER.test(base) || !meaning || text.length > TERM_MAX) return null;
	return {
		text,
		base: line(base, TERM_MAX),
		meaning: line(meaning, TEXT_MAX),
		note: line(note, TERM_MAX),
		...(isNothing(other) && { isUsual: true })
	};
}

/** Reads the lines that are finished and finds their words in the text. */
export function readGlosses(written: string, body: string): Gloss[] {
	const glosses: Gloss[] = [];
	const lower = body.toLowerCase();
	// With letters that change their length there is no telling the places apart.
	const loose = lower.length === body.length ? lower : body;
	const taken = new Set<string>();
	let place = 0;
	for (const one of written.split('\n')) {
		const gloss = readLine(one);
		if (!gloss) continue;
		const { text } = gloss;
		const exact = locateNear(body, text, place, taken);
		const start = exact >= 0 ? exact : locateNear(loose, text.toLowerCase(), place, taken);
		if (start < 0) continue;
		glosses.push({ start, ...gloss, text: body.slice(start, start + text.length) });
		taken.add(`${start} ${text.length}`);
		place = start;
	}
	return glosses;
}

/** Reads what a single word means, or the expression it is a part of. */
export function readGloss(
	written: string,
	body: string,
	word: { start: number; text: string }
): Explained | null {
	const found = written.split('\n').flatMap((one) => readLine(one) ?? [])[0];
	if (!found) return null;
	const end = word.start + word.text.length;
	for (let from = Math.max(0, end - found.text.length); from <= word.start; from++) {
		const start = locate(body, found.text, from);
		if (start < 0 || start > word.start) break;
		if (start + found.text.length >= end) return { start, ...found };
	}
	return { ...found, ...word };
}
