import { lexer } from 'marked';
import { expect, it } from 'vitest';
import { settled } from './live-markdown.ts';

const TEXT = `Con **soy yo** y *tú*:

| Hora | Español |
| --- | --- |
| 1:00 | **es la una** |
| 2:00 | **son las dos** |

> **A las dos.** O drugiej.`;

it('never shows unfinished marks', () => {
	const leaves = (tokens: any[]): string[] =>
		tokens.flatMap((token) =>
			token.type === 'table'
				? [token.header, ...token.rows].flat().flatMap((cell) => leaves(cell.tokens))
				: token.tokens
					? leaves(token.tokens)
					: token.type === 'space'
						? []
						: [token.text ?? token.raw]
		);
	for (let end = 0; end <= TEXT.length; end++)
		expect(leaves(lexer(settled(TEXT.slice(0, end)))).join(' ')).not.toMatch(/\*\*|\||---/);
});

it('leaves a finished text as it is', () => {
	expect(settled(TEXT)).toBe(TEXT);
	expect(settled('Hola')).toBe('Hola');
});
