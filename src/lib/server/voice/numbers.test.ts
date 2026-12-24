import { describe, expect, it } from 'vitest';
import { numberOf } from '../../exercises/numbers.ts';
import { inWords } from './numbers.ts';
import { toRead } from './parts.ts';

/** Every number of a line is in words afterwards, or the whole line is as it was. */
const LINES: Record<string, [string, string][]> = {
	it: [
		['Milano, 1980.', 'Milano, millenovecentottanta.'],
		['Nel 2024 aveva 23 anni.', 'Nel duemilaventiquattro aveva ventitré anni.'],
		['Il treno delle 18:30 parte alle 9.15 o all’1:00.', 'Il treno delle diciotto e trenta parte alle nove e quindici o all’una.'],
		['Costa 12,50 €, non 1 euro.', 'Costa dodici euro e cinquanta, non un euro.'],
		['Il 25% di 1.250.000 persone', 'Il venticinque per cento di un milione duecentocinquantamila persone'],
		['È nato il 1 maggio, al 2° piano, 3ª porta.', 'È nato il primo maggio, al secondo piano, terza porta.'],
		['Pesa 3,5 chili a 30°.', 'Pesa tre virgola cinque chili a trenta gradi.'],
		['1 su 3, 5 milioni di €', 'Uno su tre, cinque milioni di euro']
	],
	es: [
		['En 1980 vivía aquí.', 'En mil novecientos ochenta vivía aquí.'],
		['300 personas, 300 euros, 21 años y 1 hora', 'Trescientas personas, trescientos euros, veintiún años y una hora'],
		['A la 1:30 o a las 18:45', 'A la una y treinta o a las dieciocho y cuarenta y cinco'],
		['Son 12,50 € en el 1º piso.', 'Son doce euros con cincuenta en el primer piso.']
	],
	fr: [
		['En 1980, à 18h30', 'En mille neuf cent quatre-vingts, à dix-huit heures trente'],
		['Le 1er mai, au 9e étage', 'Le premier mai, au neuvième étage'],
		['21 ans, 71 jours, 80 000 habitants', 'Vingt et un ans, soixante et onze jours, quatre-vingt mille habitants'],
		['Ça coûte 12,50 €.', 'Ça coûte douze euros cinquante.']
	],
	de: [
		['Am 15. Mai 1964 um 9.15 Uhr', 'Am fünfzehnten Mai neunzehnhundertvierundsechzig um neun Uhr fünfzehn'],
		['Er wohnt im 2. Stock, es ist 1 Uhr.', 'Er wohnt im zweiten Stock, es ist ein Uhr.'],
		['Das kostet 12,50 €, 3,5 % mehr.', 'Das kostet zwölf Euro fünfzig, drei Komma fünf Prozent mehr.'],
		['Ich bin 31. Und du?', 'Ich bin einunddreißig. Und du?']
	],
	en: [
		['In 1980, 2024 and 1905', 'In nineteen eighty, twenty twenty-four and nineteen oh five'],
		['On May 3, 1999 at 9:05', 'On May third, nineteen ninety-nine at nine oh five'],
		['It cost $12.50, or £1.5 million.', 'It cost twelve dollars fifty, or one point five million pounds.'],
		['The 2nd of 1,980 rooms', 'The second of one thousand nine hundred and eighty rooms']
	],
	pl: [
		['W 1980 roku, a potem w 2024 r.', 'W tysiąc dziewięćset osiemdziesiątym roku, a potem w dwa tysiące dwudziestym czwartym roku.'],
		['Od 8:00 do 16:00, o 18:30', 'Od ósmej do szesnastej, o osiemnastej trzydzieści'],
		['12,50 zł, 2 zł, 5 zł i 1 €', 'Dwanaście złotych pięćdziesiąt groszy, dwa złote, pięć złotych i jedno euro'],
		['Na 2. piętrze, 3. klasa, 21. miejsce', 'Na drugim piętrze, trzecia klasa, dwudzieste pierwsze miejsce'],
		['Dziś jest 3 maja, do 25 grudnia 2 godziny.', 'Dziś jest trzeci maja, do dwudziestego piątego grudnia dwie godziny.']
	]
};

describe.each(Object.entries(LINES))('in %s', (language, lines) => {
	it.each(lines)('%s', (line, words) => expect(inWords(line, language)).toBe(words));
});

it('leaves what somebody could say in several ways', () => {
	for (const [language, ...lines] of [
		['it', 'Ho 1 cane.', 'Chiama lo 06 1234 5678.', 'La stanza A4, 8-10 euro, 2:1, 007', 'Nessun numero'],
		['es', 'Vinieron 21 clientes.', 'Hay 300 coches.'],
		['de', 'Ich habe 1 Hund.', 'Der 2. Zug kommt.', 'Am 2. und 3. Mai', 'Am 15.05.1964', 'Vor 1 Woche'],
		['fr', 'Il a 1 enfant.'],
		['en', 'Call 555 123 4567.', 'Flight BA2490'],
		['pl', 'Mam 2 psy i 5 studentów.', 'Około 100 osób', 'Od 5 do 10 km', 'W 2. połowie', 'W 5 miastach'],
		['ja', '3人']
	])
		for (const line of lines) expect(inWords(line, language!)).toBe(line);
});

it('counts as the exercises do', () => {
	for (const language of ['it', 'es', 'fr', 'de', 'en'])
		for (let number = 0; number <= 100; number++) {
			const words = inWords(`(${number})`, language).slice(1, -1);
			expect([language, words, numberOf(words.replaceAll('-', ' '), language)]).toEqual([language, words, number]);
		}
});

it('is quick with anything', () => {
	for (const part of ['1', '1 ', '1.', '1,000', '12:', '€1', '1980 r. ', '-5', 'a1 ', '1°'])
		for (const language of Object.keys(LINES)) inWords(part.repeat(300), language);
});

it('spells the French numbers that the voice breaks in two', () => {
	expect(toRead('Le train part à 18h30. Dix-sept ou soixante-dix-huit ? Dix-neuf.', 'fr').replaceAll('\n', ' ')).toBe(
		'Le train part à di-zuit heures trente. Di-sept ou soixante-di-zuit ? Dix-neuf.'
	);
	expect(toRead('dix-huit', 'es')).toBe('dix-huit');
});

it('gives the voice its parts in words, unless that is more than it takes', () => {
	expect(toRead('Sì. Il 25% di noi parte alle 18:30.', 'it')).toBe('Sì.\nIl venticinque per cento di noi parte alle diciotto e trenta.');
	const many = '1974, 1975, '.repeat(12).trim();
	expect(toRead(many, 'it')).not.toMatch(/\d/);
	const more = '777.777, '.repeat(50).trim();
	expect(toRead(more, 'it').length).toBeLessThanOrEqual(1000);
});
