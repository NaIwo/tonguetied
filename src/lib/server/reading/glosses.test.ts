import { describe, expect, it } from 'vitest';
import { takeCues } from '../tones.ts';
import { Glossary, paragraphsOf, sentenceAt, speakersIn, toldAt, toldIn } from '../../reading.ts';
import { readGloss, readGlosses } from './glosses.ts';

const BODY = 'La casa es vieja. Ana se dio cuenta.\n\n## Más\n\nUna casa y dos casas.';
const placesOf = (written: string, body = BODY) =>
	readGlosses(written, body).map(({ start, text }) => [start, text]);

describe('explanations', () => {
	it('are found in the text and cleaned', () => {
		expect(readGlosses('casa | la casa |  dom,  budynek |\nse dio cuenta | darse cuenta | zauważyć | ona, przeszły', BODY)).toEqual([
			{ start: 3, text: 'casa', base: 'la casa', meaning: 'dom, budynek', note: '' },
			{ start: 22, text: 'se dio cuenta', base: 'darse cuenta', meaning: 'zauważyć', note: 'ona, przeszły' }
		]);
	});

	it('may come in a slightly wrong order', () => {
		// "es" again after "vieja" does not send all that follows to the end of the text.
		expect(placesOf('vieja | viejo | stary\nes | ser | być\ncuenta | cuenta | rachunek')).toEqual([
			[11, 'vieja'],
			[8, 'es'],
			[29, 'cuenta']
		]);
	});

	it('go to the next place when a word comes again with another meaning', () => {
		const body = 'Ana va al banco. Compra pan. Luego se sienta en un banco del parque.';
		const glosses = readGlosses('banco | el banco | bank\nCompra | comprar | buy\nbanco | el banco | bench', body);
		expect(glosses.map(({ start, meaning }) => [start, meaning])).toEqual([
			[10, 'bank'],
			[17, 'buy'],
			[51, 'bench']
		]);
		expect(new Glossary(glosses).find(51, 'banco')?.meaning).toBe('bench');
	});

	it('are of whole words, whatever the size of the letters', () => {
		expect(placesOf('una | un | jeden\nas | as | as\nmás | más | więcej')).toEqual([
			[46, 'Una'],
			[41, 'Más']
		]);
		expect(placesOf('猫 | 猫 | kot', '黒猫がいる。')).toEqual([[1, '猫']]);
	});

	it('leave out lines that make no sense', () => {
		expect(placesOf('\n---\n| | |\ncasa\ncasa | la casa\ncasa | la casa | \nburro | el burro | osioł')).toEqual([]);
	});

	it('are found for a single word, also as a part of an expression', () => {
		const dio = { start: 25, text: 'dio' };
		expect(readGloss('se dio cuenta | darse cuenta | zauważyć', BODY, dio)).toMatchObject({
			start: 22,
			text: 'se dio cuenta'
		});
		expect(readGloss('Here it is:\ndio | dar | dać', BODY, dio)).toMatchObject(dio);
		// Not the same words as in the text, so it is about what was tapped.
		expect(readGloss('darse | darse cuenta | zauważyć', BODY, dio)).toMatchObject(dio);
		expect(readGloss('I do not know.', BODY, dio)).toBeNull();
	});
});

describe('a glossary', () => {
	const glossary = new Glossary(
		readGlosses('dio | dar | dać\nse dio cuenta | darse cuenta | zauważyć\ncasa | la casa | dom', BODY)
	);
	it('prefers the expression to the word', () => {
		expect(glossary.find(25, 'dio')?.base).toBe('darse cuenta');
	});
	it('looks behind an apostrophe', () => {
		const body = "Il boit l'eau. Un verre d'eau.";
		const french = new Glossary(readGlosses("eau | l'eau | woda", body));
		expect(french.find(8, "l'eau")?.meaning).toBe('woda');
		expect(french.find(24, "d'eau")?.meaning).toBe('woda');
		expect(french.find(24, 'l’ami')).toBeNull();
	});
	it('knows the same word in another place', () => {
		expect(glossary.find(50, 'casa')?.base).toBe('la casa');
		expect(glossary.find(61, 'casas')).toBeNull();
	});
});

describe('a page', () => {
	it('is taken apart without losing anything', () => {
		const paragraphs = paragraphsOf(BODY, 'es');
		expect(paragraphs.map(({ start, text, isHeading }) => [start, text, isHeading])).toEqual([
			[0, 'La casa es vieja. Ana se dio cuenta.', false],
			[41, 'Más', true],
			[46, 'Una casa y dos casas.', false]
		]);
		for (const { start, text, tokens } of paragraphs) {
			expect(tokens.map((token) => token.text).join('')).toBe(text);
			expect(BODY.startsWith(text, start)).toBe(true);
			for (const token of tokens) expect(BODY.startsWith(token.text, token.start)).toBe(true);
		}
		expect(paragraphs[0]?.tokens.filter(({ isWord }) => isWord)).toHaveLength(8);
	});

	it('has sentences', () => {
		const [first] = paragraphsOf(BODY, 'es');
		if (!first) throw new Error('no paragraph');
		expect(sentenceAt(first, 8, 'es')).toEqual({ start: 0, text: 'La casa es vieja.' });
		expect(sentenceAt(first, 25, 'es')).toEqual({ start: 18, text: 'Ana se dio cuenta.' });
		expect(sentenceAt(first, 9999, 'es')).toEqual({ start: 18, text: 'Ana se dio cuenta.' });
	});

	it('has turns in a conversation, and nothing moves', () => {
		const body = '## Un café\n\nEn el bar.\n\nAna: Hola. ¿Qué tal?\nLuis: Bien.\nMuy bien.\nAna (ríe): Ya.';
		const paragraphs = paragraphsOf(body, 'es');
		expect(paragraphs.map(({ text, turn }) => [text, turn?.side])).toEqual([
			['Un café', undefined],
			['En el bar.', undefined],
			['Ana: Hola. ¿Qué tal?', 0],
			['Luis: Bien.\nMuy bien.', 1],
			['Ana (ríe): Ya.', 0]
		]);
		for (const { start, text, turn, tokens } of paragraphs) {
			expect(body.startsWith(text, start)).toBe(true);
			expect(tokens.map((token) => token.text).join('')).toBe(text);
			for (const token of tokens) expect(body.startsWith(token.text, token.start)).toBe(true);
			// The name and what is said are pieces of their own, with ")" and "¿".
			for (const place of turn ? [turn.name, turn.speech] : [])
				expect(tokens.some((token) => token.start === start + place)).toBe(true);
		}
		const [, , hola] = paragraphs;
		if (!hola) throw new Error('no turn');
		expect(sentenceAt(hola, body.indexOf('Hola'), 'es').text).toBe('Hola.');
		expect(sentenceAt(hola, body.indexOf('tal'), 'es')).toEqual({
			start: body.indexOf('¿'),
			text: '¿Qué tal?'
		});
		expect(sentenceAt(hola, hola.start, 'es')).toEqual({ start: hola.start, text: 'Ana:' });
	});
});

describe('a page that is read aloud', () => {
	const told = (body: string) => toldIn(paragraphsOf(body, 'es'), speakersIn(body), 'es');

	it('has every sentence in its place, without the names', () => {
		const body = '# En el tren\n\nEl tren sale a las diez.\n\nAna: ¿Quieres la mitad?\nLuis: Muchas gracias, Ana.\nAna: Es muy buena.';
		const lines = told(body);
		expect(lines.map(({ text }) => text)).toEqual([
			...['En el tren', 'El tren sale a las diez.', '¿Quieres la mitad?', 'Muchas gracias, Ana.', 'Es muy buena.']
		]);
		for (const { start, text } of lines) expect(body.slice(start, start + text.length)).toBe(text);
		expect(lines.map(({ speaker }) => speaker)).toEqual(['', '', 'Ana', 'Luis', 'Ana']);
		expect(lines.map(({ voice }) => voice)).toEqual(['other-woman', 'other-woman', 'woman', 'man', 'woman']);
	});
	it('can begin anywhere, and at a name with what they say', () => {
		const body = 'El tren sale a las diez.\n\nAna: ¿Quieres la mitad?\nLuis: Muchas gracias, Ana.\nAna: Es muy buena.';
		const from = (text: string) => toldAt(told(body), body.indexOf(text));
		expect(from('El tren')).toBe(0);
		expect(from('diez')).toBe(0);
		expect(from('Ana:')).toBe(1);
		expect(from('mitad')).toBe(1);
		expect(from('Luis')).toBe(2);
		expect(from('buena')).toBe(3);
		expect(toldAt(told(body), body.length)).toBe(3);
	});
	it('has each cue where it belongs, with all they say there', () => {
		const act = (written: string) => {
			const { text, cues } = takeCues(written);
			const lines = toldIn(paragraphsOf(text, 'es'), speakersIn(text), 'es', cues);
			for (const { start, text: line } of lines) expect(text.slice(start, start + line.length)).toBe(line);
			return lines.map(({ text, tone = '', toneAt = 0 }) => [text, tone, toneAt]);
		};
		expect(act('Marta mira la puerta. Luego dice: [annoyed] «¡Basta ya! No quiero más gatos.» El gato se va a casa.')).toEqual([
			['Marta mira la puerta.', '', 0],
			['Luego dice: «¡Basta ya! No quiero más gatos.»', 'annoyed', 11],
			['El gato se va a casa.', '', 0]
		]);
		expect(act('[sad] —No lo sé todavía. Mañana te llamo —dice Ana. Luego se va a casa.')).toEqual([
			['—No lo sé todavía. Mañana te llamo —dice Ana.', 'sad', 0],
			['Luego se va a casa.', '', 0]
		]);
		expect(act('Ana: [dryly] Muchas gracias por todo. Hasta mañana entonces.\nLuis: De nada, señora.\nAna: Es muy buena.')).toEqual([
			['Muchas gracias por todo. Hasta mañana entonces.', 'dryly', 0],
			['De nada, señora.', '', 0],
			['Es muy buena.', '', 0]
		]);
		// Told, so it is over with the sentence. At the end there is nothing to say any more.
		expect(act('[relieved] El tren llega por fin. Ana sube la primera. [sighs]')).toEqual([
			['El tren llega por fin.', 'relieved', 0],
			['Ana sube la primera.', '', 0]
		]);
		const long = act(`[sad] «${'No quiero ir a la escuela hoy. '.repeat(30)}»`);
		expect(long.length).toBeGreaterThan(3);
		expect(long.filter(([, tone]) => tone)).toHaveLength(1);
	});
	it('has one voice when nobody talks', () => {
		expect(told('El gato mira por la ventana.')).toMatchObject([{ speaker: '', voice: 'woman' }]);
	});
});
