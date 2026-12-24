import { describe, expect, it } from 'vitest';
import * as layout from './layout.ts';
import { cleanText, pagesOf, readWritten, splitTitle } from './layout.ts';

/** In milliseconds. Not the time on the clock, as other programs may keep the computer busy. */
const cpuTime = () => process.cpuUsage().user / 1000;

const cleanBody = (text: string, language = 'es') => layout.cleanBody(text, language);

describe('cleaning a text', () => {
	it('joins the lines of a paragraph that a page has broken', () => {
		const text = `Todos los días, a las ocho de la mañana, un gato gris se sien-
ta delante de la pescadería de Carmen. No maúlla, no pide nada.
Solo mira. Carmen dice que es el cliente más educado del
barrio.`;
		expect(cleanBody(text)).toBe(
			'Todos los días, a las ocho de la mañana, un gato gris se sienta delante de la pescadería de Carmen. No maúlla, no pide nada. Solo mira. Carmen dice que es el cliente más educado del barrio.'
		);
	});

	it('leaves verses, dialogues and lists as they are', () => {
		const verses = 'Verde que te quiero verde.\nVerde viento. Verdes ramas.\nEl barco sobre la mar';
		expect(cleanBody(verses)).toBe(verses);
		const dialogue =
			'Ana: Hola, ¿qué tal estás hoy, mi querido amigo?\nLuis: Muy bien, gracias, aunque tengo mucho sueño.\n— Y yo.';
		expect(cleanBody(dialogue)).toBe(dialogue);
	});

	it('leaves long verses and menus alone, but not German prose', () => {
		const verses = `Souvent, pour s'amuser, les hommes d'équipage
Prennent des albatros, vastes oiseaux des mers,
Qui suivent, indolents compagnons de voyage,
Le navire glissant sur les gouffres amers.`;
		expect(cleanBody(verses, 'fr')).toBe(verses);
		const menu = `Ensalada de tomate con cebolla y atún ... 6,50 €
Sopa de pescado con pan y un poco de ajo ... 7,20 €
Flan de la casa con nata y canela ... 3,00 €`;
		expect(cleanBody(menu)).toBe(menu);
		const prose = `Gestern ging Anna mit ihrem alten braunen
Hund in den Park und traf dort einen Mann mit
Hut, der ihr eine seltsame Geschichte erzählte.`;
		expect(cleanBody(prose, 'de')).not.toContain('\n');
		// What Claude writes has no lines that end by chance.
		expect(cleanText(prose)).toBe(prose);
	});

	it('joins the narrow columns of a newspaper', () => {
		const column = `Un gato gris se sienta todos
los días delante de la tienda
de Carmen. No pide nada, solo
mira a la gente que pasa por
la calle.`;
		expect(cleanBody(column)).toBe(column.replaceAll('\n', ' '));
	});

	it('keeps the hyphens that belong to the words', () => {
		expect(cleanBody('Vor-\nund Nachteile', 'de')).toBe('Vor- und Nachteile');
		expect(cleanBody('dit-\nil', 'fr')).toBe('dit-il');
		expect(cleanBody('reve-\nla', 'es')).toBe('revela');
	});

	it('gives a heading a paragraph of its own', () => {
		expect(cleanBody('Fin.\n## Capítulo dos\nEl gato salió.')).toBe('Fin.\n\n## Capítulo dos\n\nEl gato salió.');
	});

	it('takes long lines for paragraphs', () => {
		const long = 'Una frase bastante larga que sigue y sigue. '.repeat(5).trim();
		expect(cleanBody(`${long}\n${long}`)).toBe(`${long}\n\n${long}`);
	});

	it('drops what nobody can see and what the database does not take', () => {
		expect(cleanBody('\ufeffuna\u00ad\u200b pa\0labra\u00a0 más\r\n\r\n\r\n\r\n fin\ud800')).toBe(
			'una palabra más\n\nfin\ufffd'
		);
		// The parts of a family stay together.
		expect(cleanBody('👨‍👩‍👧')).toBe('👨‍👩‍👧');
	});

	it('is quick with anything', () => {
		const started = cpuTime();
		for (const text of ['\n', ' ', 'a\n', '- ', '#', '*', 'A:', '-\n', 'a-\n', '\u0301\u0316'])
			splitTitle(readWritten(cleanBody(text.repeat(300_000))).body);
		expect(cpuTime() - started).toBeLessThan(5000);
	});
});

describe('the title', () => {
	it('is the first line if it looks like one', () => {
		expect(splitTitle('El gato del mercado\n\nEra gris.')).toEqual({
			title: 'El gato del mercado',
			body: 'Era gris.'
		});
		expect(splitTitle('El gato\nEra gris.')).toEqual({ title: 'El gato', body: 'Era gris.' });
	});

	it('is otherwise the name of the file or how the text begins', () => {
		const text = 'Era gris y no pedía nada a nadie, ni siquiera los domingos por la tarde.';
		expect(splitTitle(text, 'el gato')).toEqual({ title: 'el gato', body: text });
		expect(splitTitle(text)).toEqual({
			title: 'Era gris y no pedía nada a nadie, ni siquiera los…',
			body: text
		});
		expect(splitTitle('Gato')).toEqual({ title: 'Gato', body: 'Gato' });
	});

	it('is not something that somebody says, an item of a list or a greeting', () => {
		for (const text of ['Ana: Hola\nLuis: Muy bien', '1. Lava las manzanas\n2. Corta', '— Hola\n— Adiós'])
			expect(splitTitle(text).body).toBe(text);
		expect(splitTitle('Hallo Anna!\n\nwie geht es dir')).toEqual({
			title: 'Hallo Anna!',
			body: 'Hallo Anna!\n\nwie geht es dir'
		});
		// What Claude calls a title is one.
		expect(readWritten('# ¿Dónde está?\n\nAquí.')).toEqual({ title: '¿Dónde está?', body: 'Aquí.' });
	});

	it('leaves the gaps of an exercise', () => {
		expect(readWritten('# Ir\n\nYo ____ (ir) al __gran__ mercado').body).toBe('Yo ____ (ir) al gran mercado');
	});

	it('is read while a text is being written, without the marks', () => {
		expect(readWritten('# El **gato**')).toMatchObject({ title: 'El gato' });
		expect(readWritten('# El gato\n\nEra **gris**.\n\n---\n\nFin')).toEqual({
			title: 'El gato',
			body: 'Era gris.\n\nFin'
		});
	});
});

describe('pages', () => {
	const paragraph = (length: number) => 'Llueve hoy. '.repeat(length / 12).trim();

	it('are made of whole paragraphs', () => {
		const body = Array.from({ length: 10 }, () => paragraph(480)).join('\n\n');
		const pages = pagesOf(body, 'es');
		expect(pages.join('\n\n')).toBe(body);
		expect(pages.map((page) => page.split('\n\n').length)).toEqual([2, 2, 2, 2, 2]);
	});

	it('do not end with a heading, and the last one is not almost empty', () => {
		const body = [paragraph(1200), '## Dos', paragraph(1380), paragraph(120)].join('\n\n');
		expect(pagesOf(body, 'es')).toEqual([
			paragraph(1200),
			`## Dos\n\n${paragraph(1380)}\n\n${paragraph(120)}`
		]);
	});

	it('divide what is too long between sentences, and at worst anywhere', () => {
		const pages = pagesOf(paragraph(6000), 'es');
		expect(pages.length).toBeGreaterThan(3);
		for (const page of pages) expect(page).toMatch(/^Llueve.*hoy\.$/);
		const endless = pagesOf('a'.repeat(10_000), 'es');
		expect(endless.join('')).toHaveLength(10_000);
		expect(Math.max(...endless.map(({ length }) => length))).toBeLessThan(3000);
	});

	it('never end in the middle of a sentence', () => {
		const body = '«Buongiorno, dott. Bianchi!» dice il sig. Rossi. «Chi è?» chiede Anna. '.repeat(60).trim();
		const pages = pagesOf(body, 'it');
		expect(pages.length).toBeGreaterThan(2);
		for (const page of pages) expect(page).toMatch(/^«.*(?:Rossi|Anna)\.$/su);
	});

	it('are shorter where a character says more', () => {
		expect(pagesOf('今日は雨が降っています。'.repeat(100), 'ja').length).toBeGreaterThan(1);
	});
});
