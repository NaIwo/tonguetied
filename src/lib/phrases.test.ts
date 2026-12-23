import { expect, it } from 'vitest';
import { endingOf, examplesIn, phrasesIn, sentenceWith } from './phrases.ts';

const MESSAGE = `Kelner nalewa. **Querer** zmienia środek:

| Kto | Querer | |
| --- | --- | --- |
| yo | **quiero** | chcę |

> **¿Qué quiere ella?** Czego ona chce?
> **Quiero un té.** Chcę herbatę.

A **quiero** już znasz. Reszta przyjdzie **…**`;

it('finds the phrases in bold', () => {
	expect(phrasesIn(MESSAGE)).toEqual(['Querer', 'quiero', 'Qué quiere ella', 'Quiero un té']);
	expect(phrasesIn('nothing')).toEqual([]);
});

it('finds the sentence a phrase is from', () => {
	expect(sentenceWith(MESSAGE, 'znasz')).toBe('A quiero już znasz.');
	expect(sentenceWith(MESSAGE, 'quiero un té')).toBe('Quiero un té.');
	expect(sentenceWith(MESSAGE, 'chcę')).toContain('yo | quiero | chcę');
	expect(sentenceWith(MESSAGE, 'not there')).toBe('');
});

it('reads what there is to remember', () => {
	expect(examplesIn('> **a las ocho** o ósmej\n> **para llevar** – na wynos\ntext')).toEqual([
		{ term: 'a las ocho', meaning: 'o ósmej' },
		{ term: 'para llevar', meaning: 'na wynos' }
	]);
});

it('finds the question a message ends with', () => {
	expect(endingOf('Bien.\n\n¿Qué **quiere** ella?\n')).toBe('¿Qué **quiere** ella?');
	expect(endingOf('¿Y tú?')).toBe('¿Y tú?');
	for (const last of ['> **Hola.** Hi.', '| a | b |\n| --- | --- |', 'Pick one:\n- a\n- b', 'word '.repeat(60)])
		expect(endingOf(`Bien.\n\n${last}`)).toBe('');
});
