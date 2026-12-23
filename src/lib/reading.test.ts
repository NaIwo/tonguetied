import { expect, it } from 'vitest';
import { opensLikeABook, paragraphsOf } from './reading.ts';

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
