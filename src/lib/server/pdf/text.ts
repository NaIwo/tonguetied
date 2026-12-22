// Puts the pieces of text in a PDF, which only have places on a page, back into lines and
// paragraphs. An empty line stands between paragraphs.

/** Where the piece begins is in the last two numbers of `transform`, from the bottom left. */
export type Piece = {
	str: string;
	transform: number[];
	width: number;
	height: number;
	hasEOL: boolean;
};

export function linesOf(pieces: Piece[]) {
	const lines: { text: string; x: number; y: number; size: number }[] = [];
	let end = 0;
	let isOpen = false;
	for (const { str, transform, width, height, hasEOL } of pieces) {
		const [x = 0, y = 0] = transform.slice(4);
		const line = lines.at(-1);
		if (str.trim()) {
			if (line && isOpen && Math.abs(line.y - y) < line.size / 2) {
				const isApart = x - end > line.size * 0.15 && !/\s$/.test(line.text) && !/^\s/.test(str);
				line.text += (isApart ? ' ' : '') + str;
			} else lines.push({ text: str, x, y, size: height || 10 });
			isOpen = true;
			end = x + width;
		} else if (str && line && isOpen) line.text += ' ';
		if (hasEOL) isOpen = false;
	}

	// The usual distance between two lines, to notice a bigger one, and where lines begin.
	const steps = lines.slice(1).map(({ y }, index) => (lines[index]?.y ?? y) - y);
	const usual = smaller(steps.filter((step) => step > 0));
	const left = smaller(lines.map(({ x }) => x));
	const text: string[] = [];
	for (const [index, { text: line, x, size }] of lines.entries()) {
		const before = lines[index - 1];
		const step = steps[index - 1] ?? 0;
		const isIndented = x - left > size && x - left < size * 5 && before && before.x - left < size;
		const isBigger = before && Math.abs(before.size - size) > size * 0.15;
		if (before && (step > usual * 1.35 || step < 0 || isIndented || isBigger)) text.push('');
		text.push(line.replace(/\s+/g, ' ').trim());
	}
	return text;
}

/** Not the middle one, as in a short text there are as many gaps between paragraphs as lines. */
const smaller = (numbers: number[]) =>
	numbers.toSorted((a, b) => a - b)[Math.floor(numbers.length / 3)] ?? 0;

/** The name of the book is on every page, only the number changes. */
const pattern = (line: string) => line.replace(/\d+/g, '#').trim().toLowerCase();

const IS_NUMBER = /^[\s\d–—|/.-]*$/;
/** At the top and at the bottom, where the name of the book or the chapter may be. */
const EDGE = 2;

/** Leaves out what is printed on every page, and joins sentences that go on on the next one. */
export function joinPages(pages: string[][]) {
	const counts = new Map<string, number>();
	for (const all of pages) {
		const lines = all.filter((line) => !IS_NUMBER.test(line));
		const edges = [...lines.slice(0, EDGE), ...lines.slice(-EDGE)].map(pattern);
		for (const line of new Set(edges)) counts.set(line, (counts.get(line) ?? 0) + 1);
	}
	const isPrinted = (line = '') =>
		IS_NUMBER.test(line) ||
		(pages.length > 3 && (counts.get(pattern(line)) ?? 0) > pages.length / 4);

	let text = '';
	for (const lines of pages) {
		let [from, to] = [0, lines.length];
		while (from < to && isPrinted(lines[from])) from++;
		while (to > from && isPrinted(lines[to - 1])) to--;
		const page = lines.slice(from, to).join('\n');
		if (!page) continue;
		const last = text.slice(text.lastIndexOf('\n') + 1);
		// In German most sentences go on with a capital sooner or later, but no heading is that long.
		const goesOn =
			/[\p{L},;\u2010-]$/u.test(last) && (last.length > 40 ? /^\p{L}/u : /^\p{Ll}/u).test(page);
		text += (text && (goesOn ? '\n' : '\n\n')) + page;
	}
	return text;
}
