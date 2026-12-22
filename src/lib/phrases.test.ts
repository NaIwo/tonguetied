import { expect, it } from 'vitest';
import { examplesIn, phrasesIn, sentenceWith } from './phrases.ts';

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
