import { describe, expect, it } from 'vitest';
import { addressOf, aloud, isTone, linesOf, sentencesIn, speakable, SPEECH_MAX } from './speech.ts';

describe('speakable', () => {
	it('leaves out what is only for the eye', () => {
		expect(speakable('  **Quiero**\n un   _café_ ☕ ')).toBe('Quiero un café');
		expect(speakable('ferro\u00adcarril')).toBe('ferrocarril');
		expect(speakable('el/la estudiante')).toBe('el, la estudiante');
		expect(speakable('Cafe\u0301')).toBe('Café');
	});

	it('keeps what a sentence sounds like', () => {
		for (const text of ['¿Dónde está?', "J'ai faim !", 'Dov’è?', '3,50 €', 'Straße – links; rechts…'])
			expect(speakable(text)).toBe(text);
	});

	it('is empty when there is nothing to say', () => {
		for (const text of ['', ' … ', '👍', '***', '\0']) expect(speakable(text)).toBe('');
	});
});

describe('linesOf', () => {
	it('keeps a short text together', () => {
		expect(linesOf('Hola. ¿Qué tal?', 'es')).toEqual(['Hola. ¿Qué tal?']);
		expect(linesOf('…', 'es')).toEqual([]);
	});

	it('cuts a long text between sentences', () => {
		const sentence = 'Ayer por la tarde fui al mercado con mi abuela y compramos tomates y queso.';
		const lines = linesOf(Array(9).fill(sentence).join(' '), 'es');
		expect(lines.length).toBeGreaterThan(2);
		expect(lines.join(' ')).toBe(Array(9).fill(sentence).join(' '));
		for (const line of lines) expect(line).toMatch(/^Ayer.*queso\.$/);
	});

	it('cuts a sentence that never ends, without losing any of it', () => {
		const words = Array(600).fill('palabra').join(' ');
		const lines = linesOf(words, 'es');
		expect(lines.join(' ')).toBe(words);
		expect(linesOf('a'.repeat(3000), 'es').join('')).toHaveLength(3000);
		for (const line of [...lines, ...linesOf('a'.repeat(3000), 'es')])
			expect(line.length).toBeLessThanOrEqual(SPEECH_MAX);
	});
});

it('has an address for every line', () => {
	expect(addressOf({ text: '¿Qué & cómo?', language: 'es', voice: 'other-man' })).toBe(
		'/voice/es/other-man?text=%C2%BFQu%C3%A9+%26+c%C3%B3mo%3F'
	);
	expect(addressOf({ text: 'a', language: 'fr' })).toBe('/voice/fr/woman?text=a');
	const said = { text: 'Dice: no', language: 'es', tone: 'a little sad' };
	expect(addressOf(said, 'x')).toBe('/voice/es/woman?text=Dice%3A+no&tone=a+little+sad&v=x');
	expect(addressOf({ ...said, toneAt: 6 })).toBe('/voice/es/woman?text=Dice%3A+no&tone=a+little+sad&at=6');
	expect(addressOf({ text: 'a', language: 'fr', isLive: true }, 'x')).toBe('/voice/fr/woman?text=a&live=&v=x');
});

it('knows a tone from anything else', () => {
	for (const tone of ['sighs', 'a little annoyed']) expect(isTone(tone)).toBe(true);
	for (const other of ['', 'x', 'Angry', 'sad]', '[sad', 'sad\n', ' sad', 'very  sad', 'one two three four', 'zażenowany', 'a'.repeat(31)])
		expect(isTone(other)).toBe(false);
});

describe('aloud', () => {
	const reply = `Kawa! Czyli **Quiero un café.** A **té** to **el té**, prawda?

| Osoba | Forma |
| --- | --- |
| yo | **quiero** |

> **Quiero té.** Chcę herbaty.

- **uno**
1. **dos**

**¿Qué quieres tú?**`;

	it('says each language with its own accent, and nothing that is only to be seen', () => {
		const lines = aloud(reply, 'es', 'pl');
		expect(lines.map(({ text, language }) => `${language} ${text}`)).toEqual([
			...['pl Kawa!', 'pl Czyli', 'es Quiero un café.', 'pl A', 'es té', 'pl to', 'es el té'],
			...['pl prawda?', 'es ¿Qué quieres tú?']
		]);
		expect(lines.map(({ by }) => by ?? '-').join()).toBe('es,es,-,es,-,es,-,es,-');
		expect(lines.map(({ isJoined = false }) => Number(isJoined)).join('')).toBe('001011110');
	});

	it('has a tone for the first sentence alone', () => {
		const tones = aloud('Vale. Entonces **fuiste** al cine. ¿Con quién?', 'es', 'es', 'amused').map(({ tone }) => tone);
		expect(tones).toEqual(['amused', undefined]);
		// All of it, whatever language its parts are in, but nobody sighs twice.
		const how = (text: string, tone: string) => aloud(text, 'es', 'pl', tone).map(({ tone }) => tone ?? '-').join(' ');
		expect(how('Och, **lo siento**, Robin. I co teraz?', 'gently')).toBe('gently gently gently -');
		expect(how('Och, **lo siento**, Robin. I co teraz?', 'sighs')).toBe('sighs - - -');
		expect(how('Och\nI co?', 'gently')).toBe('gently -');
	});

	it('reads one language in one go', () => {
		expect(aloud('Vale. Entonces **fuiste** al cine. ¿Con quién?', 'es')).toEqual([
			{ text: 'Vale.', language: 'es' },
			{ text: 'Entonces fuiste al cine. ¿Con quién?', language: 'es' }
		]);
	});

	it('does not change what is said already while the rest is being written', () => {
		for (const [text, explained] of [
			[reply, 'pl'],
			['Vale. **Fuiste** al cine. ¿Con quién?\n\n> **a** b', 'es']
		] as const) {
			const whole = aloud(text, 'es', explained);
			for (let end = 0; end <= text.length; end++) {
				const soFar = aloud(text.slice(0, end), 'es', explained).slice(0, -1);
				// One long line may still grow into two, but not lose or repeat anything.
				expect(whole.slice(0, soFar.length)).toEqual(soFar);
			}
		}
	});
});

describe('the sentences of a text', () => {
	const of = (text: string) => sentencesIn(text, 'es').map(({ text }) => text);

	it('know where they begin', () => {
		const text = 'Lucía está en la pared.  Tiene las manos blancas.';
		expect(sentencesIn(text, 'es')).toEqual([
			{ start: 0, text: 'Lucía está en la pared.' },
			{ start: text.indexOf('Tiene'), text: 'Tiene las manos blancas.' }
		]);
	});
	it('are not too short to be heard', () => {
		expect(of('Lucía no mira abajo. Nunca. Tiene miedo a las alturas.')).toEqual([
			'Lucía no mira abajo.',
			'Nunca. Tiene miedo a las alturas.'
		]);
		expect(of('Lucía no mira abajo. Nunca.')).toEqual(['Lucía no mira abajo. Nunca.']);
		expect(of('No.')).toEqual(['No.']);
	});
	it('are whole when somebody is quoted or a word is shortened', () => {
		const it = (text: string) => sentencesIn(text, 'it').map(({ text }) => text);
		expect(it('«Questo gatto è suo?» chiede. Anna dice di no.')).toEqual(['«Questo gatto è suo?» chiede.', 'Anna dice di no.']);
		expect(it('«Buongiorno, dott. Bianchi!» dice. Il dottore tace.')).toEqual([
			'«Buongiorno, dott. Bianchi!» dice.',
			'Il dottore tace.'
		]);
	});
	it('leave out what nobody can say', () => {
		expect(of(' … ')).toEqual([]);
		expect(of('')).toEqual([]);
	});
	it('are cut when no voice could take them, and nothing is lost', () => {
		const text = 'palabra '.repeat(200).trim();
		const parts = sentencesIn(text, 'es');
		for (const { text: part, start } of parts) {
			expect(part.length).toBeLessThanOrEqual(SPEECH_MAX);
			expect(text.slice(start, start + part.length)).toBe(part);
		}
		expect(parts.map(({ text: part }) => part).join(' ')).toBe(text);
	});
});
