// Makes a readable text out of whatever was pasted, copied from a file or written by Claude:
// paragraphs with an empty line between them, headings that start with "## ".
import { BODY_MAX, TITLE_MAX } from '../../reading.ts';
import { sentencesOf } from '../../sentences.ts';
import { MARKS } from '../../validation.ts';

/** Lines of a book or a letter are about this long; whole paragraphs are longer. */
const WRAPPED = { min: 40, max: 130 };
const ENDS_SENTENCE = /[.!?…。！？]["'”’»)\]]*$/;
const STARTS_SMALL = /^\p{Ll}/u;
/** Somebody says something, or an item of a list. */
const OWN_LINE = /^(?:\p{Lu}[\p{L}\p{M} .]{0,24}:|[-–—•*]|\d{1,3}[.)])\s*\S/u;

const HYPHEN = /(?<=\p{L})[-\u2010]$/u;
/** Words before which a hyphen is not only there because the line ended. */
const AFTER_HYPHEN: Record<string, RegExp> = {
	de: /^(?:und|oder|bis|u\.)\s/,
	fr: /^(?:je|tu|ils?|elles?|on|nous|vous|ce|moi|toi|l[aeu]i?|les|leur|y|en|ci|là)(?!\p{L})/u
};

/** "Vor- und Nachteile", but "dit-il". */
const AND = /^(?:und|oder|bis|u\.)\s/;

const isWrapped = (line: string) => line.length >= WRAPPED.min && line.length <= WRAPPED.max;

/** Verses, a menu: every line begins with a capital, and many of them end with something. */
const isLineByLine = (lines: string[]) =>
	lines.length > 2 &&
	lines.every((line) => !STARTS_SMALL.test(line)) &&
	lines.filter((line) => /[^\p{L}\p{M}\s-]$/u.test(line)).length >= lines.length / 2 &&
	lines.every((line) => line.length <= WRAPPED.max);

/** A column of a newspaper: no line would have had room for the first word of the next one. */
function isColumn(lines: string[]) {
	const width = lines.reduce((longest, { length }) => Math.max(longest, length), 0);
	const next = lines.slice(1);
	return (
		lines.length > 3 &&
		width >= 20 &&
		width < WRAPPED.min + 10 &&
		next.filter((line) => STARTS_SMALL.test(line)).length >= next.length / 2 &&
		next.every((line, index) => {
			const room = width - (lines[index]?.length ?? 0);
			return room <= line.split(' ', 1).join().length + 1;
		})
	);
}

/** Joins the lines of a paragraph that were only broken because the page was not any wider. */
function unwrap(paragraph: string, language: string) {
	const lines = paragraph.split('\n');
	const isNarrow = isColumn(lines);
	if (!isNarrow && isLineByLine(lines)) return paragraph;
	// Put together at the end, as cutting the end off a growing text takes longer and longer.
	const parts = [lines[0] ?? ''];
	for (const [index, line] of lines.slice(1).entries()) {
		const before = lines[index] ?? '';
		if (OWN_LINE.test(line)) parts.push('\n');
		else if (HYPHEN.test(before) && STARTS_SMALL.test(line)) {
			if (!AFTER_HYPHEN[language]?.test(line)) parts.push((parts.pop() ?? '').slice(0, -1));
			else if (AND.test(line)) parts.push(' ');
		} else if (isNarrow) parts.push(' ');
		else if (isWrapped(before) && (STARTS_SMALL.test(line) || !ENDS_SENTENCE.test(before)))
			parts.push(' ');
		// The last line of a sentence can end anywhere, but the next one would have fitted in a verse.
		else if (isWrapped(before) && isWrapped(line)) parts.push(' ');
		// Every line is a paragraph of its own.
		else if (before.length > WRAPPED.max || line.length > WRAPPED.max) parts.push('\n\n');
		else parts.push('\n');
		parts.push(line);
	}
	return parts.join('');
}

/** Without what nobody can see or the database does not take. */
export const cleanText = (text: string) =>
	text
		.slice(0, BODY_MAX)
		.toWellFormed()
		.replace(MARKS, '$1')
		.normalize('NFC')
		.replace(/\r\n?|[\u2028\u2029\f\v]/g, '\n')
		// Soft hyphens and marks that nobody can see, but not those that join letters and emoji.
		.replace(/[\u00ad\u200b\u2060\ufeff]/g, '')
		.replace(/[^\S\n]+/g, ' ')
		.replace(/[\0-\x09\x0b-\x1f\x7f-\x9f]/g, '')
		.replace(/ ?\n ?/g, '\n')
		// A heading stands alone, whatever comes right before or after it.
		.replace(/^(?=#{1,6} )/gm, '\n')
		.replace(/^(#{1,6} .+)\n/gm, '$1\n\n')
		.replace(/\n{3,}/g, '\n\n')
		.trim();

/** The same for what comes from elsewhere, where a line may end in the middle of a sentence. */
export const cleanBody = (text: string, language: string) =>
	cleanText(text)
		.split('\n\n')
		.map((paragraph) => unwrap(paragraph, language))
		.join('\n\n');

/** Not a gap to fill in: "Yo ____ al mercado". */
const withoutBold = (text: string) =>
	text.replace(/\*\*/g, '').replace(/(?<![\p{L}_])__(?=[^\s_])([^\n_]+)__(?!_)/gu, '$1');

const plain = (line: string) =>
	withoutBold(line.replace(/^#+\s+/, ''))
		.replace(/\s+/g, ' ')
		.trim();

/** Cut after a word. */
export function shorten(text: string, length = TITLE_MAX) {
	if (text.length <= length) return text;
	const cut = text.slice(0, length).toWellFormed();
	return `${cut.slice(0, cut.lastIndexOf(' ') > length / 2 ? cut.lastIndexOf(' ') : length)}…`;
}

/** Finds the title at the top of a text. Without one, it is called after how it begins. */
export function splitTitle(body: string, name = '') {
	const [first = '', ...rest] = body.split('\n\n');
	const [line = '', ...lines] = first.split('\n');
	const isMarked = /^#\s/.test(line);
	const isTitle =
		isMarked ||
		(line.length <= 80 &&
			!/[.,;:…]$/.test(line) &&
			!/^["„“«]/.test(line) &&
			!OWN_LINE.test(line) &&
			!OWN_LINE.test(lines[0] ?? ''));
	// It may be how a letter or a story begins.
	if (isTitle && !isMarked && /[?!]$/.test(line)) return { title: plain(line), body };
	if (isTitle && plain(line) && (rest.length || lines.length))
		return {
			title: shorten(plain(line)),
			body: [lines.join('\n'), ...rest].filter(Boolean).join('\n\n')
		};
	return { title: shorten(plain(name) || plain(line), name ? TITLE_MAX : 50), body };
}

/** What Claude writes: Markdown, in which only headings are kept. */
export const readWritten = (text: string) =>
	splitTitle(
		withoutBold(text.replace(/^[ \t]*[-*_]{3,}[ \t]*$/gm, ''))
			.replace(/\n{3,}/g, '\n\n')
			.trim()
	);

/** About a screen and a half on a phone. A character of Chinese or Japanese is worth more. */
const PAGE = 1400;
const DENSE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu;
const sizeOf = (text: string) => text.length + 1.5 * (text.match(DENSE)?.length ?? 0);

/** Splits a paragraph that would fill several pages. */
function* parts(paragraph: string, language: string): Generator<string> {
	if (sizeOf(paragraph) <= PAGE * 1.3) {
		yield paragraph;
		return;
	}
	let part = '';
	for (const { segment } of sentencesOf(paragraph, language)) {
		if (part && sizeOf(part + segment) > PAGE) {
			yield part.trim();
			part = '';
		}
		part += segment;
		// Not a sentence that anybody could read.
		while (part.length > PAGE * 2) {
			const cut = part.lastIndexOf(' ', PAGE) > 0 ? part.lastIndexOf(' ', PAGE) : PAGE;
			yield part.slice(0, cut).toWellFormed();
			part = part.slice(cut).trimStart();
		}
	}
	if (part.trim()) yield part.trim();
}

export function pagesOf(body: string, language: string) {
	const pages: string[] = [];
	let page = '';
	for (const paragraph of body.split('\n\n').flatMap((text) => [...parts(text, language)])) {
		if (page && sizeOf(page) + sizeOf(paragraph) > PAGE) {
			// A heading belongs to what comes after it.
			const heading = /(?:^|\n\n)(#+ [^\n]*)$/.exec(page);
			const rest = heading ? page.slice(0, heading.index) : page;
			if (rest) pages.push(rest);
			page = rest && heading ? (heading[1] ?? '') : heading ? page : '';
		}
		page = page ? `${page}\n\n${paragraph}` : paragraph;
	}
	const last = pages.at(-1);
	// Nobody turns a page for two lines.
	if (last && sizeOf(page) < PAGE / 4) pages[pages.length - 1] = `${last}\n\n${page}`;
	else if (page) pages.push(page);
	return pages;
}
