// What came of saying a text, as the answer to an exercise: the places of the words that were off,
// each as "from-to" with spaces between them, or FINE.
import type { HeardWord } from '../pronunciation.ts';

export type Place = { start: number; end: number };

export const FINE = 'fine';

/** Without words that were left out nothing is known about how they are said, but they are not right. */
export const isOff = ({ verdict, isMissing }: Pick<HeardWord, 'verdict' | 'isMissing'>) =>
	verdict === 'off' || isMissing;

export const answerFrom = (words: HeardWord[]) =>
	words.filter(isOff).map(({ start, end }) => `${start}-${end}`).join(' ') || FINE;

/** The words of a text that were off. Null if the answer does not say anything about it. */
export function offIn(text: string, answer: string): Place[] | null {
	if (answer.trim() === FINE) return [];
	const places = answer.split(/\s+/).flatMap((part): Place[] => {
		const [, start, end] = /^(\d{1,4})-(\d{1,4})$/.exec(part) ?? [];
		const place = { start: Number(start), end: Number(end) };
		return place.start < place.end && place.end <= text.length ? [place] : [];
	});
	return places.length ? places.toSorted((a, b) => a.start - b.start) : null;
}

export type Piece = { text: string; isOff: boolean };

/** Cuts a text at these words. */
export function piecesOf(text: string, off: Place[]): Piece[] {
	const pieces: Piece[] = [];
	let at = 0;
	for (const { start, end } of off) {
		if (start < at) continue;
		pieces.push({ text: text.slice(at, start), isOff: false }, { text: text.slice(start, end), isOff: true });
		at = end;
	}
	return [...pieces, { text: text.slice(at), isOff: false }].filter((piece) => piece.text);
}
