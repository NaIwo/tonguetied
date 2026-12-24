// Numbers, prices and times by their value, however they are written: "3,5" and "3.50 €", "8h30" and
// "08:30", "8 pm" and "20:00", "sesenta y dos" and "62".
import type { Token } from './spelling.ts';
import { spelledOut, withoutAccents } from './spelling.ts';

export type Value = {
	number?: number;
	/** Written in words. Two of these are compared as words, or "un" would be "una". */
	isSpelt?: boolean;
	/** Minutes since midnight or noon. */
	minutes?: number;
	/** Not known for "8:30", which can be in the evening too. */
	half?: 'am' | 'pm';
};
/** A value and the tokens that say it. */
export type Found = { at: number; span: number; value: Value };

const HALF_DAY = 12 * 60;

export function isSameValue(one: Value, other: Value): boolean {
	if (one.minutes !== undefined && other.minutes !== undefined)
		return one.minutes === other.minutes && (!one.half || !other.half || one.half === other.half);
	if (one.number !== undefined && other.number !== undefined)
		return one.number === other.number && !(one.isSpelt && other.isSpelt);
	// "a las 8" and "8:00"
	const [time, number] = one.minutes === undefined ? [other, one.number] : [one, other.number];
	const hour = number !== undefined && Number.isInteger(number) ? timeOf(number, 0) : null;
	return hour ? isSameValue(time, hour) : false;
}

function timeOf(hour: number, minute: number, half?: 'am' | 'pm'): Value | null {
	if (hour > 24 || minute > 59) return null;
	const known = half ?? (hour > 12 && hour < 24 ? 'pm' : hour === 0 || hour === 24 ? 'am' : undefined);
	return { minutes: (hour * 60 + minute) % HALF_DAY, ...(known && { half: known }) };
}

const HALF = String.raw`(?:\s?([ap])\.?\s?m\b)`;
const LITERALS: [RegExp, (found: string[]) => Value | null][] = [
	[
		new RegExp(String.raw`(?<![\d.,:])(\d{1,2})\s?[:.h]\s?(\d{2})(?![\d]|[.,:]\d)${HALF}?`, 'giu'),
		([, hour, minute, half]) => timeOf(Number(hour), Number(minute), halfOf(half))
	],
	[
		new RegExp(String.raw`(?<![\d.,:])(\d{1,2})${HALF}`, 'giu'),
		([, hour, half]) => timeOf(Number(hour), 0, halfOf(half))
	],
	[/(?<![\d.,:])(\d{1,2})\s?h(?![\p{L}\d]|\s?\d)/giu, ([, hour]) => timeOf(Number(hour), 0)],
	// 1.000 and 1 000, but not 3,50.
	[
		/(?<![\d.,:])\d{1,3}(?:([.,\s'’])\d{3})(?:\1\d{3})*(?!\d)/gu,
		([all = '']) => ({ number: Number(all.replace(/\D/g, '')) })
	],
	[
		/(?<![\d.,:])(\d{1,6})(?:[.,]|\s?(?:€|£|\$|euros?|eur|zł)\s?)(\d{1,2})(?![\d]|[.,:]\d)/giu,
		([, whole, part]) => ({ number: Number(`${whole}.${part}`) })
	],
	// 15th, 1º, 1er
	[
		/(?<![\d.,:])(\d{1,6})(?:st|nd|rd|th|er|ère|e|ème|[ºª°])(?!\p{L})/giu,
		([, whole]) => ({ number: Number(whole) })
	],
	[/(?<![\d.,:])\d{1,15}(?![.,:]?\d)/gu, ([all]) => ({ number: Number(all) })]
];
const halfOf = (letter: string | undefined) =>
	letter ? (letter.toLowerCase() === 'p' ? 'pm' : 'am') : undefined;

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, at) => from + at);
type Words = [number, ...string[]][];
const listed = (from: number, words: string): Words =>
	words.trim().split(/\s+/).map((word, index) => [from + index, word.replaceAll('_', ' ')]);
/** Tens with the units after them, put together by the language. */
type Put = (ten: string, unit: string, number: number) => string[];
const composed = (tens: Words, units: Words, put: Put) =>
	tens.flatMap(([ten, word]): Words =>
		units.flatMap(([unit, ...forms]): Words =>
			forms.map((form) => [ten + unit, ...put(word ?? '', form, unit)])
		)
	);
const tens = (words: string, from = 20): Words =>
	words.trim().split(/\s+/).map((word, index) => [from + index * 10, word]);

function wordsFor(language: string): Words {
	switch (language) {
		case 'en': {
			const small = listed(0, `
				zero one two three four five six seven eight nine ten eleven twelve thirteen
				fourteen fifteen sixteen seventeen eighteen nineteen
			`);
			const round = tens('twenty thirty forty fifty sixty seventy eighty ninety');
			const all = composed(round, small.slice(1, 10), (ten, unit) => [`${ten} ${unit}`]);
			return [...small, ...round, ...all, [100, 'a hundred', 'one hundred']];
		}
		case 'es': {
			const small = listed(0, `
				cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece
				catorce quince dieciseis diecisiete dieciocho diecinueve veinte veintiuno
				veintidos veintitres veinticuatro veinticinco veintiseis veintisiete veintiocho
				veintinueve
			`);
			const units: Words = [[1, 'un', 'una', 'uno'], ...small.slice(2, 10)];
			const round = tens('treinta cuarenta cincuenta sesenta setenta ochenta noventa', 30);
			const all = composed(round, units, (ten, unit) => [`${ten} y ${unit}`]);
			const short: Words = [[1, 'un', 'una'], [21, 'veintiun', 'veintiuna']];
			return [...small, ...short, ...round, ...all, [100, 'cien', 'ciento']];
		}
		case 'fr': {
			const small = listed(0, `
				zero un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze
				quinze seize dix_sept dix_huit dix_neuf
			`);
			const upTo = (count: number): Words => [[1, 'un', 'une'], ...small.slice(2, count)];
			const put = (ten: string, unit: string, number: number) => {
				const hasEt = number === 1 || (number === 11 && ten === 'soixante');
				return [`${ten} ${unit}`, ...(hasEt ? [`${ten} et ${unit}`] : [])];
			};
			const round = tens('vingt trente quarante cinquante soixante');
			const regional: Words = [[70, 'septante'], [90, 'nonante']];
			const others: Words = [
				...([[1, 'une'], [70, 'soixante dix'], [80, 'quatre vingt', 'quatre vingts']] as Words),
				...([[90, 'quatre vingt dix'], [100, 'cent']] as Words)
			];
			return [
				...[...small, ...round, ...regional, ...others],
				...composed([...round, ...regional], upTo(10), put),
				...composed([[60, 'soixante'], [80, 'quatre vingt']], upTo(20), put)
			];
		}
		case 'de': {
			const small = listed(0, `
				null eins zwei drei vier fünf sechs sieben acht neun zehn elf zwölf dreizehn
				vierzehn fünfzehn sechzehn siebzehn achtzehn neunzehn
			`);
			const units: Words = [[1, 'ein'], ...small.slice(2, 10)];
			const round = tens('zwanzig dreißig vierzig fünfzig sechzig siebzig achtzig neunzig');
			const all = composed(round, units, (ten, unit) => [`${unit}und${ten}`]);
			const one: Words[number] = [1, 'ein', 'eine', 'einen', 'einem', 'einer', 'eines'];
			return [...small, one, [2, 'zwo'], ...round, ...all, [100, 'hundert', 'einhundert']];
		}
		case 'it': {
			const small = listed(0, `
				zero uno due tre quattro cinque sei sette otto nove dieci undici dodici tredici
				quattordici quindici sedici diciassette diciotto diciannove
			`);
			const round = tens('venti trenta quaranta cinquanta sessanta settanta ottanta novanta');
			const all = composed(round, [[1, 'uno', 'un'], ...small.slice(2, 10)], (ten, unit) => [
				(/^[uo]/.test(unit) ? ten.slice(0, -1) : ten) + unit
			]);
			return [...small, [1, 'un', 'una'], ...round, ...all, [100, 'cento']];
		}
		case 'pl': {
			const small = listed(0, `
				zero jeden dwa trzy cztery pięć sześć siedem osiem dziewięć dziesięć jedenaście
				dwanaście trzynaście czternaście piętnaście szesnaście siedemnaście osiemnaście
				dziewiętnaście
			`);
			// "dwóch braci", "z pięcioma kolegami"
			const cases: Words = [
				...([[1, 'jedna', 'jedno', 'jednego', 'jednej', 'jedną'], [2, 'dwie', 'dwaj', 'dwóch']] as Words),
				...([[3, 'trzej', 'trzech'], [4, 'czterej', 'czterech']] as Words),
				...listed(5, `
					pięciu sześciu siedmiu ośmiu dziewięciu dziesięciu jedenastu dwunastu trzynastu
					czternastu piętnastu szesnastu siedemnastu osiemnastu dziewiętnastu
				`)
			];
			const round = tens(`
				dwadzieścia trzydzieści czterdzieści pięćdziesiąt sześćdziesiąt siedemdziesiąt
				osiemdziesiąt dziewięćdziesiąt
			`);
			const roundCases = tens(`
				dwudziestu trzydziestu czterdziestu pięćdziesięciu sześćdziesięciu siedemdziesięciu
				osiemdziesięciu dziewięćdziesięciu
			`);
			const put: Put = (ten, unit) => [`${ten} ${unit}`];
			return [
				...[...small, ...cases, ...round, ...roundCases, [100, 'sto', 'stu'] as Words[number]],
				...composed(round, [...small.slice(1, 10), ...cases.slice(1, 4)], put),
				...composed(roundCases, cases.slice(1, 9), put),
				...ordinalsPl()
			];
		}
		default:
			return [];
	}
}

/** Hours and days are counted like this: "o ósmej", "dwudziestego pierwszego maja". */
function ordinalsPl(): Words {
	const stems = `
		pierwsz drug trzeci czwart piąt szóst siódm ósm dziewiąt dziesiąt jedenast dwunast trzynast
		czternast piętnast szesnast siedemnast osiemnast dziewiętnast
	`;
	const forms = (stem: string) => {
		const [y, soft] = [/[gi]$/.test(stem) ? '' : 'y', stem.endsWith('g') ? 'i' : ''];
		return [`${stem}a`, `${stem}${soft}ej`, `${stem}${soft || y}`, `${stem}${soft}ego`];
	};
	const inForms = (words: Words): Words => words.map(([number, stem = '']) => [number, ...forms(stem)]);
	const small = inForms(listed(1, stems));
	const round = inForms(tens('dwudziest trzydziest'));
	// "dwudziesta pierwsza", both in the same form.
	const all = round.flatMap(([ten, ...tens]) =>
		small.slice(0, 9).map(([unit, ...units]): Words[number] => [
			ten + unit,
			...units.map((one, index) => `${tens[index]} ${one}`)
		])
	);
	return [...small, ...round, ...all];
}

const known = new Map<string, Map<string, number>>();
function namesOf(language: string) {
	const found = known.get(language);
	if (found) return found;
	const names = new Map(
		wordsFor(language).flatMap(([number, ...words]) =>
			words.flatMap((word) => [withoutAccents(word), spelledOut(word)].map((name) => [name, number] as const))
		)
	);
	known.set(language, names);
	return names;
}
/** "quatre vingt dix neuf" */
const LONGEST = 4;

/** What a word says as a number, up to a hundred. */
export const numberOf = (key: string, language: string) => namesOf(language).get(withoutAccents(key));

export function numbersIn(text: string, tokens: Token[], language: string): Found[] {
	const found: Found[] = [];
	if (/\d/.test(text))
		for (const [pattern, read] of LITERALS)
			for (const match of text.matchAll(pattern)) {
				const [start, end] = [match.index, match.index + match[0].length];
				const at = tokens.findIndex((token) => token.start === start);
				const span = tokens.filter((token) => token.start >= start && token.end <= end).length;
				const value = read([...match]);
				if (at >= 0 && span && value) found.push({ at, span, value });
			}
	const names = namesOf(language);
	for (const at of tokens.keys())
		for (const span of range(1, Math.min(LONGEST, tokens.length - at))) {
			const words = tokens.slice(at, at + span).map(({ key }) => key);
			const number = names.get(withoutAccents(words.join(' ')));
			if (number !== undefined) found.push({ at, span, value: { number, isSpelt: true } });
		}
	return found;
}
