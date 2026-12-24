import { expect, it } from 'vitest';
import { LENGTHS, minutesFor, minutesOf, nameOfLength, opensLikeABook, paragraphsOf, SECTIONS, wordsFor, type Length } from './reading.ts';
import { LEVELS } from './levels.ts';
import { oursFor } from './server/reading/covers.ts';

const STORY =
	'Marco aveva chiamato Davide tre volte in due settimane. «Ci vediamo sabato?», scrisse. Davide non rispose.\n\n—Hola —dijo. Y nada más. "Ya."\n\n## Dopo\n\nFine.';

it('takes a page apart without losing anything, also where somebody speaks', () => {
	const paragraphs = paragraphsOf(STORY, 'it');
	for (const { start, text, tokens } of paragraphs) {
		expect(tokens.map((token) => token.text).join('')).toBe(text);
		expect(STORY.slice(start, start + text.length)).toBe(text);
		for (const token of tokens) expect(STORY.startsWith(token.text, token.start)).toBe(true);
	}
	const said = paragraphs.map(({ tokens }) => tokens.filter(({ isSaid }) => isSaid).map(({ text }) => text).join(''));
	expect(said).toEqual(['«Ci vediamo sabato?»', '—Hola "Ya."', '', '']);
});

it('begins with a big letter only where there is one, and room for it', () => {
	const opens = (text: string) => opensLikeABook(paragraphsOf(text, 'es'));
	expect(opens(STORY)).toBe(true);
	expect(opens(`## Uno\n\n${STORY}`)).toBe(true);
	expect(opens('Querida Marta:\n\nTe escribo.')).toBe(false);
	expect(opens(`¿${STORY}`)).toBe(false);
	expect(opens('Ana: Hola.\nLuis: Hola.\nAna: Ya.')).toBe(false);
});

it('takes as many minutes at every level, with more words', () => {
	for (const length of Object.keys(LENGTHS) as Length[]) {
		const words = LEVELS.map((level) => wordsFor(length, level));
		expect(words).toEqual([...words].sort((one, other) => one - other));
		for (const level of LEVELS) expect(minutesFor(wordsFor(length, level), level)).toBe(LENGTHS[length]);
	}
	expect(minutesFor(0, 'A1')).toBe(1);
});

it('is much shorter in the first topic, and grows with them', () => {
	const at = (grown: number) => (Object.keys(LENGTHS) as Length[]).map((length) => wordsFor(length, 'A1', grown));
	expect(at(0)).toEqual([40, 60, 80]);
	expect(at(0.5).every((words, index) => words > at(0)[index]! && words < at(1)[index]!)).toBe(true);
	expect(at(1)).toEqual(at(undefined as never));
	expect([minutesOf('long', 'A1', 0), minutesOf('long', 'A1')]).toEqual([1, 8]);
	expect([nameOfLength('long', 'A1', 0), nameOfLength('long', 'A1')]).toEqual(['Long', '8 min']);
});

it('has covers for everybody before there are ideas, no two alike in a section', () => {
	for (const level of LEVELS)
		for (const { kind } of SECTIONS) {
			const covers = oursFor(level, kind);
			expect(covers).toHaveLength(6);
			for (const of of ['title', 'drawing'] as const) expect(new Set(covers.map((one) => one[of])).size).toBe(6);
		}
});
