import { describe, expect, it } from 'vitest';
import { cutOff, heardOf } from './cut-off.ts';
import { aloud } from './speech.ts';

const REPLY = `Kawa! Czyli **Quiero un café.** A gdzie pijesz kawę?

| Osoba | Forma |
| --- | --- |
| yo | **quiero** |

**¿Dónde tomas el café?**`;
const lines = aloud(REPLY, 'es', 'pl');
const lineWith = (word: string) => lines.findIndex(({ text }) => text.includes(word));

describe('what was heard', () => {
	it('ends with the last whole word', () => {
		const half = (word: string, share: number) => heardOf(REPLY, lines, lineWith(word), share);
		expect(half('Kawa', 0)).toBe('');
		expect(half('Quiero', 0)).toBe('Kawa! Czyli');
		expect(half('Quiero', 0.6)).toBe('Kawa! Czyli **Quiero un');
		expect(half('gdzie', 0.8)).toBe('Kawa! Czyli **Quiero un café.** A gdzie pijesz');
		expect(half('Dónde', 0.5)?.endsWith('**¿Dónde')).toBe(true);
	});

	it('is everything once the last word was said', () => {
		expect(heardOf(REPLY, lines, lines.length - 1, 1)).toBeNull();
	});

	it('is right even when some of it could not be read out', () => {
		const spanish = lines.filter(({ language }) => language === 'es');
		expect(heardOf(REPLY, spanish, 1, 0)).toBe('Kawa! Czyli **Quiero un café');
	});
});

describe('a reply that was cut off', () => {
	it('shows where, and keeps what was there to be seen', () => {
		expect(cutOff(REPLY, 'Kawa! Czyli **Quiero un')).toBe(
			'Kawa! Czyli **Quiero un…**\n\n| Osoba | Forma |\n| --- | --- |\n| yo | **quiero** |'
		);
		expect(cutOff(REPLY, 'Kawa! Czyli')).toMatch(/^Kawa! Czyli…\n\n\|/);
		expect(cutOff('Vale. ¿Y tú?', 'Vale')).toBe('Vale…');
	});
});
