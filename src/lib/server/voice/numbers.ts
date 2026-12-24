// Writes the numbers of a line in words for the built-in voices, which swallow half of "1980" when it
// is in digits. A wrong word is worse than a number said badly, so digits stay wherever the sentence
// decides on the form and does not tell which: "1 Hund", "300 miles", "od 5 km".

type Gender = 'm' | 'f';
/** What a "one" at the end of a number turns into: "uno", "un" or "una". */
type Form = 'alone' | Gender;

const list = (words: string) => words.trim().split(/\s+/).map((word) => word.replaceAll('_', ' '));
const part = (rest: number, words: string, between = ' ') => (rest ? between + words : '');

/** Numbers in one language, up to a billion. */
type Cardinal = (number: number, form?: Form) => string;

const IT = {
	small: list(`zero uno due tre quattro cinque sei sette otto nove dieci undici dodici tredici quattordici
		quindici sedici diciassette diciotto diciannove`),
	tens: list('_ _ venti trenta quaranta cinquanta sessanta settanta ottanta novanta')
};
const italian: Cardinal = (number, form = 'alone') => {
	if (number === 1) return { alone: 'uno', m: 'un', f: 'una' }[form];
	if (number < 20) return IT.small[number] ?? '';
	if (number < 100) {
		const ten = IT.tens[Math.floor(number / 10)] ?? '';
		const unit = number % 10;
		if (!unit) return ten;
		return (unit === 1 || unit === 8 ? ten.slice(0, -1) : ten) + (unit === 3 ? 'tré' : IT.small[unit]);
	}
	const [size, one, many] = number < 1000 ? [100, 'cento', 'cento'] : [1000, 'mille', 'mila'];
	const count = Math.floor(number / size);
	const rest = number % size;
	if (number < 1e6) {
		const start = count === 1 ? one : italian(count) + many;
		const end = rest === 3 ? 'tré' : italian(rest);
		// "centotto", "novecentottanta"
		return (/^ott/.test(end) && size === 100 ? start.slice(0, -1) : start) + part(rest, end, '');
	}
	const millions = Math.floor(number / 1e6);
	return `${millions === 1 ? 'un milione' : `${italian(millions)} milioni`}${part(number % 1e6, italian(number % 1e6))}`;
};

const ES = {
	small: list(`cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince
		dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro
		veinticinco veintiséis veintisiete veintiocho veintinueve`),
	tens: list('_ _ _ treinta cuarenta cincuenta sesenta setenta ochenta noventa'),
	hundreds: list(`_ ciento doscientos trescientos cuatrocientos quinientos seiscientos setecientos
		ochocientos novecientos`)
};
const spanish: Cardinal = (number, form = 'alone') => {
	if (number === 1) return { alone: 'uno', m: 'un', f: 'una' }[form];
	if (number === 21) return { alone: 'veintiuno', m: 'veintiún', f: 'veintiuna' }[form];
	if (number < 30) return ES.small[number] ?? '';
	const size = number < 100 ? 10 : number < 1000 ? 100 : 1000;
	const rest = number % size;
	const count = Math.floor(number / size);
	if (size === 10) return ES.tens[count] + part(rest, spanish(rest, form), ' y ');
	if (number === 100) return 'cien';
	if (size === 100) {
		const hundreds = ES.hundreds[count] ?? '';
		return (form === 'f' ? hundreds.replace(/os$/, 'as') : hundreds) + part(rest, spanish(rest, form));
	}
	const thousands = count === 1 ? 'mil' : `${spanish(count, form === 'f' ? 'f' : 'm')} mil`;
	if (number < 1e6) return thousands + part(rest, spanish(rest, form));
	const millions = Math.floor(number / 1e6);
	const start = millions === 1 ? 'un millón' : `${spanish(millions, 'm')} millones`;
	return start + part(number % 1e6, spanish(number % 1e6, form));
};

const FR = {
	small: list(`zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze
		seize dix-sept dix-huit dix-neuf`),
	tens: list('_ _ vingt trente quarante cinquante soixante soixante quatre-vingt quatre-vingt')
};
const french: Cardinal = (number, form = 'alone') => {
	if (number === 1 && form === 'f') return 'une';
	if (number < 20) return FR.small[number] ?? '';
	if (number === 80) return 'quatre-vingts';
	if (number < 100) {
		const ten = Math.floor(number / 10);
		const rest = number - (ten === 7 || ten === 9 ? ten - 1 : ten) * 10;
		if (!rest) return FR.tens[ten] ?? '';
		return `${FR.tens[ten]}${rest % 10 === 1 && ten < 8 ? ' et ' : '-'}${french(rest, form)}`;
	}
	if (number < 1000) {
		const [count, rest] = [Math.floor(number / 100), number % 100];
		return (count === 1 ? 'cent' : `${french(count)} cent${rest ? '' : 's'}`) + part(rest, french(rest, form));
	}
	const [count, rest] = [Math.floor(number / 1000), number % 1000];
	// Only at the end "cents" and "quatre-vingts" have an "s".
	const thousands = count === 1 ? 'mille' : `${french(count).replace(/(cent|vingt)s$/, '$1')} mille`;
	if (number < 1e6) return thousands + part(rest, french(rest, form));
	const millions = Math.floor(number / 1e6);
	return `${french(millions)} million${millions > 1 ? 's' : ''}${part(number % 1e6, french(number % 1e6, form))}`;
};

const DE = {
	small: list(`null ein zwei drei vier fünf sechs sieben acht neun zehn elf zwölf dreizehn vierzehn fünfzehn
		sechzehn siebzehn achtzehn neunzehn`),
	tens: list('_ _ zwanzig dreißig vierzig fünfzig sechzig siebzig achtzig neunzig')
};
const german: Cardinal = (number, form = 'alone') => {
	if (number === 1) return { alone: 'eins', m: 'ein', f: 'eine' }[form];
	if (number < 20) return DE.small[number] ?? '';
	if (number < 100) return (number % 10 ? `${DE.small[number % 10]}und` : '') + DE.tens[Math.floor(number / 10)];
	// Years are read like this, and all other numbers can be.
	const isInHundreds = number < 1000 || (number >= 1100 && number < 2000);
	const [size, word] = isInHundreds ? [100, 'hundert'] : [1000, 'tausend'];
	const [count, rest] = [Math.floor(number / size), number % size];
	if (number < 1e6) return (count === 1 ? '' : german(count, 'm')) + word + part(rest, german(rest, form), '');
	const millions = Math.floor(number / 1e6);
	const start = millions === 1 ? 'eine Million' : `${german(millions)} Millionen`;
	return start + part(number % 1e6, german(number % 1e6, form));
};

const EN = {
	small: list(`zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen
		sixteen seventeen eighteen nineteen`),
	tens: list('_ _ twenty thirty forty fifty sixty seventy eighty ninety')
};
const ENGLISH_ORDINALS: Record<string, string> = {
	one: 'first',
	two: 'second',
	three: 'third',
	five: 'fifth',
	eight: 'eighth',
	nine: 'ninth',
	twelve: 'twelfth'
};
const english: Cardinal = (number) => {
	if (number < 20) return EN.small[number] ?? '';
	if (number < 100) return EN.tens[Math.floor(number / 10)] + part(number % 10, english(number % 10), '-');
	const [size, word] = number < 1000 ? [100, 'hundred'] : number < 1e6 ? [1000, 'thousand'] : [1e6, 'million'];
	const rest = number % size;
	return `${english(Math.floor(number / size))} ${word}${part(rest, english(rest), rest < 100 ? ' and ' : ' ')}`;
};

const PL = {
	small: list(`zero jeden dwa trzy cztery pięć sześć siedem osiem dziewięć dziesięć jedenaście dwanaście
		trzynaście czternaście piętnaście szesnaście siedemnaście osiemnaście dziewiętnaście`),
	tens: list(`_ _ dwadzieścia trzydzieści czterdzieści pięćdziesiąt sześćdziesiąt siedemdziesiąt
		osiemdziesiąt dziewięćdziesiąt`),
	hundreds: list(`_ sto dwieście trzysta czterysta pięćset sześćset siedemset osiemset dziewięćset`)
};
/** "złoty", "złote" or "złotych" */
const counted = (number: number, [one = '', few = '', many = '']: string[]) =>
	number === 1 ? one : number % 10 >= 2 && number % 10 <= 4 && ![12, 13, 14].includes(number % 100) ? few : many;
const polish: Cardinal = (number, form = 'alone') => {
	if (number === 1 && form === 'f') return 'jedna';
	if (number === 2 && form === 'f') return 'dwie';
	if (number < 20) return PL.small[number] ?? '';
	const [size, words] = number < 100 ? [10, PL.tens] : [100, PL.hundreds];
	// "dwadzieścia jeden" is that for everybody.
	const after = (rest: number) => part(rest, polish(rest, rest === 1 ? 'alone' : form));
	if (number < 1000) return (words[Math.floor(number / size)] ?? '') + after(number % size);
	const [large, names] = number < 1e6 ? [1000, 'tysiąc tysiące tysięcy'] : [1e6, 'milion miliony milionów'];
	const count = Math.floor(number / large);
	return `${count === 1 ? '' : `${polish(count)} `}${counted(count, list(names))}${after(number % large)}`;
};

const CARDINALS: Record<string, Cardinal> = { it: italian, es: spanish, fr: french, de: german, en: english, pl: polish };

/** "eighteenth", "twenty-first" */
const englishOrdinal = (number: number) =>
	english(number).replace(/[a-z]+$/, (last) => {
		return ENGLISH_ORDINALS[last] ?? (last.endsWith('y') ? `${last.slice(0, -1)}ieth` : `${last}th`);
	});
const germanOrdinal = (number: number, ending: string) =>
	({ 1: 'erst', 3: 'dritt', 7: 'siebt', 8: 'acht' }[number] ?? german(number) + (number < 20 ? 't' : 'st')) + ending;
const frenchOrdinal = (number: number) =>
	`${french(number).replace(/neuf$/, 'neuv').replace(/cinq$/, 'cinqu').replace(/(?:e|(?<=vingt|cent)s)$/, '')}ième`;
const ITALIAN_ORDINALS = list('_ primo secondo terzo quarto quinto sesto settimo ottavo nono decimo');
const italianOrdinal = (number: number, form: Gender) => {
	const word = ITALIAN_ORDINALS[number] ?? `${italian(number).replace(/tré$/, 'tree').replace(/(?<!se)[aeiou]$/, '')}esimo`;
	return form === 'f' ? word.replace(/o$/, 'a') : word;
};
const SPANISH_ORDINALS = list('_ primero segundo tercero cuarto quinto sexto séptimo octavo noveno décimo');

const POLISH_ORDINALS = {
	small: list(`zerow pierwsz drug trzec czwart piąt szóst siódm ósm dziewiąt dziesiąt jedenast dwunast trzynast
		czternast piętnast szesnast siedemnast osiemnast dziewiętnast`),
	tens: list(`_ _ dwudziest trzydziest czterdziest pięćdziesiąt sześćdziesiąt siedemdziesiąt osiemdziesiąt
		dziewięćdziesiąt`),
	hundreds: list('_ setn dwusetn trzechsetn czterechsetn pięćsetn sześćsetn siedemsetn osiemsetn dziewięćsetn')
};
/** Nouns with a form of their own, each with the ending of its number: "na 2. piętrze", "do 3. klasy". */
const POLISH_ENDINGS: Record<string, string> = {
	...{ piętro: 'e', piętra: 'ego', piętrze: 'ym', miejsce: 'e', miejsca: 'ego', miejscu: 'ym' },
	...{ dzień: 'y', dnia: 'ego', dniu: 'ym', raz: 'y', rząd: 'y', rzędu: 'ego', rzędzie: 'ym' },
	...{ klasa: 'a', klasę: 'ą', klasy: 'ej', klasie: 'ej', strona: 'a', stronę: 'ą', stronie: 'ej' }
};
/** `ending` is that of "stary": "y", "ego", "ym", "a", "ej" or "ą". */
function polishOrdinal(number: number, ending: string): string {
	if (number >= 1000) {
		// Only years are as big as that.
		const rest = number % 100;
		if (rest) return `${polish(number - rest)} ${polishOrdinal(rest, ending)}`;
		if (number === 2000) return `dwutysięczn${ending}`;
		return `tysiąc ${POLISH_ORDINALS.hundreds[number / 100 - 10]}${ending}`;
	}
	const { small, tens } = POLISH_ORDINALS;
	if (number >= 20) return tens[Math.floor(number / 10)] + ending + part(number % 10, polishOrdinal(number % 10, ending));
	// "drugi", "drugiego", "druga", but "trzecia"
	const isSoft = number === 3 || (number === 2 && !/^[aą]/.test(ending));
	return small[number] + (isSoft ? `i${ending.replace('y', '')}` : ending);
}

const MONTHS: Record<string, string> = {
	it: 'gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre',
	es: 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre',
	fr: 'janvier février mars avril mai juin juillet août septembre octobre novembre décembre',
	de: 'Januar Februar März April Mai Juni Juli August September Oktober November Dezember',
	en: 'January February March April May June July August September October November December',
	pl: 'stycznia lutego marca kwietnia maja czerwca lipca sierpnia września października listopada grudnia'
};
const isMonth = (after: string, language: string) =>
	new RegExp(`^ ${language === 'es' ? 'de ' : ''}(?:${MONTHS[language]?.replaceAll(' ', '|')})(?!\\p{L})`, 'u').test(after);

/** Of nouns that are often counted. */
const NOUNS: Record<string, { m: RegExp; f: RegExp }> = {
	it: {
		m: /^(?:euro|dollaro|centesimo|anno|mese|giorno|minuto|secondo|secolo|chilo|grammo|litro|chilometro|metro|grado)$/,
		f: /^(?:settimana|volta|persona|pagina|sterlina|tonnellata)$/
	},
	es: {
		// Those in "-os" and "-as" say it themselves.
		m: /^(?:euro|dólar(?:es)?|año|mes(?:es)?|días?|minuto|segundo|siglo|kilo|metro|grado|habitantes)$/,
		f: /^(?:libra|hora|semana|ve(?:z|ces)|persona|página|tonelada)$/
	},
	fr: {
		m: /^(?:(?:euro|dollar|centime|an|jour|siècle|kilo|gramme|litre|(?:kilo)?mètre|degré|habitant)s?|mois)$/,
		f: /^(?:(?:livre|année|heure|minute|seconde|semaine|personne|page|tonne)s?|fois)$/
	},
	de: {
		m: /^(?:Euro|Pfund|Jahr|Kilo(?:meter|gramm)?|Meter|Gramm|Liter|Grad|Prozent|Mal)$/,
		f: /^(?:Stunde|Minute|Sekunde|Woche|Person|Seite|Tonne)$/
	},
	en: { m: /./, f: /^$/ },
	pl: {
		m: new RegExp(
			`^(?:${[
				'zł|złot[ye]|złotych|grosz[ey]?|euro|procent|stopnie?|kilo',
				'dni|dzień|lata?|rok|miesi(?:ąc|ące|ęcy)|tygodnie?|tydzień',
				'(?:dolar|(?:kilo)?metr|(?:kilo)?gram|litr)(?:y|ów)?'
			].join('|')})$`
		),
		f: /^(?:(?:godzin|minut|sekund|stron)[ay]?|osob[ay]|osób)$/
	}
};
/** Words that are not what is counted: "1 de cada 3", "alle 8 di sera". */
const SMALL_WORDS: Record<string, RegExp> = {
	it: /^(?:di|del|della|e|o|su|a|ad|in|per|con|ma|che|è|sono|da|al|alle|all|nel)$/,
	es: /^(?:de|del|y|e|o|en|a|por|para|con|pero|que|es|son|al)$/,
	fr: /^(?:de|du|des|et|ou|sur|à|en|dans|pour|avec|mais|qui|que|est|sont)$/,
	de: /^(?:und|oder|aber|ist|sind|war|waren|bis)$/,
	en: /./,
	pl: /^(?:i|oraz|ale|to|jest|są)$/
};

/** What stands around a number. */
type Around = { before: string; after: string };
const lastWord = (before: string) => /([\p{L}.]+)[’'«„“"( ]*$/u.exec(before)?.[1] ?? '';
const nextWord = (after: string) => /^ (\p{L}+)/u.exec(after)?.[1] ?? '';

/** Of the noun that is counted: null where one cannot tell, and "alone" where there is none. */
function formOf({ before, after }: Around, language: string): Form | null {
	const word = nextWord(after);
	if (language === 'it' && /\ball[’']$/.test(before)) return 'f';
	if (language === 'es' && /\bla $/.test(before)) return 'f';
	if (!word || SMALL_WORDS[language]?.test(word)) return 'alone';
	const nouns = NOUNS[language];
	if (nouns?.m.test(word)) return 'm';
	if (nouns?.f.test(word)) return 'f';
	if (language !== 'es') return null;
	if (/^(?:problemas?|programas?|sistemas?|temas?|idiomas?|mapas?|planetas?|manos?|fotos?|motos?)$/.test(word)) return null;
	return /os?$/.test(word) ? 'm' : /as?$/.test(word) ? 'f' : null;
}

/** Prepositions after which German and Polish change the number, or what comes after it. */
const GERMAN_DATIVE = /^(?:in|nach|vor|seit|mit|von|aus|bei|zu|ab|binnen|innerhalb|wegen)$/i;
const POLISH_CASES =
	/^(?:od|do|z|ze|bez|dla|około|ok\.|koło|przy|przed|po|między|pomiędzy|nad|pod|ku|dzięki|wśród|oprócz|poza|powyżej|poniżej|mniej|więcej|niż)$/i;

/** A whole number in words, or null where the sentence does not say in which form. */
function whole(number: number, around: Around, language: string, canBeYear: boolean): string | null {
	const cardinal = CARDINALS[language];
	if (!cardinal || number >= 1e9) return null;
	// "En 1980 vivía"
	const isYear = number >= 1100 && number < 2100 && /^(?:en|desde|hasta|de|año)$/i.test(lastWord(around.before));
	const form = language === 'es' && isYear ? 'alone' : formOf(around, language);
	const endsWithOne = number % 10 === 1 && number % 100 !== 11;
	const ofMillions = number >= 1e6 && number % 1e6 === 0 && nextWord(around.after) && form !== 'alone';
	const of = ofMillions ? ({ it: ' di', es: ' de', fr: ' de' }[language] ?? '') : '';
	const say = (as: Form | null = form) => cardinal(number, as ?? 'alone') + of;
	switch (language) {
		case 'en':
			if (canBeYear && isEnglishYear(number, around)) return yearIn(number);
			// "1980 rooms", but "1980 felt long"
			return number >= 1100 && number < 2100 && !/s$/.test(nextWord(around.after)) ? null : say();
		case 'it':
			// "ventuno anni" is right, too.
			return number === 1 && !form ? null : say();
		case 'es':
			return !form && (endsWithOne || number % 1000 >= 200 || number >= 2e5) ? null : say();
		case 'fr':
			return !form && endsWithOne ? null : say();
		case 'de':
			if (number % 100 !== 1) return say();
			if (/^ Uhr\b/.test(around.after)) return say('m');
			return form === 'alone' || (form && !GERMAN_DATIVE.test(lastWord(around.before))) ? say() : null;
		default: {
			const word = nextWord(around.after);
			const previous = lastWord(around.before);
			// "o 8 rano"
			const isHour = number <= 24 && (!word || /^(?:rano|wieczorem|i|w|po)$/.test(word));
			if (/^o$/i.test(previous) && isHour) return polishOrdinal(number, 'ej');
			if (POLISH_CASES.test(previous)) return null;
			if (number === 1 && word.endsWith('ę')) return 'jedną';
			if (number === 1 && /^(?:euro|kilo)$/.test(word)) return 'jedno';
			if (form) return say();
			// "dwie książki", "pięciu studentów"
			const isPlain = number % 10 >= 5 || number % 10 === 0 || (number % 100 > 10 && number % 100 < 20);
			return isPlain && !/(?:ów|om|ami|ach|źni|ści|cy|rzy|dzy|li|ni|dzi|zn)$/.test(word) ? say() : null;
		}
	}
}

const BEFORE_YEARS =
	/^(?:in|since|until|till|by|from|to|of|around|about|before|after|between|and|year|the|spring|summer|autumn|winter|early|late|mid)$/i;
const isEnglishYear = (number: number, { before, after }: Around) =>
	number >= 1100 &&
	number < 2100 &&
	(!nextWord(after) ||
		/^(?:was|is|has|had|saw|and|or|when|which|as|this|its)$/.test(nextWord(after)) ||
		BEFORE_YEARS.test(lastWord(before)) ||
		new RegExp(`(?:${MONTHS.en?.replaceAll(' ', '|')})(?: \\w+)?,? $`).test(before));
function yearIn(number: number) {
	const [century, rest] = [Math.floor(number / 100), number % 100];
	if (century === 20 && rest < 10) return english(number);
	return `${english(century)} ${rest ? (rest < 10 ? 'oh ' : '') + english(rest) : 'hundred'}`;
}

/** "18:30" as somebody says it. */
function timeIn(hour: number, minute: number, { before, after }: Around, language: string): string | null {
	const minutes = (between = ' ') => part(minute, CARDINALS[language]?.(minute) ?? '', between);
	switch (language) {
		case 'it':
			return italian(hour, 'f') + minutes(' e ');
		case 'es':
			return spanish(hour, 'f') + minutes(' y ');
		case 'fr':
			return `${french(hour, 'f')} heure${hour > 1 ? 's' : ''}${minutes()}`;
		case 'de':
			return `${german(hour, 'm')} Uhr${minutes()}`;
		case 'en':
			if (minute) return `${english(hour)}${minute < 10 ? ' oh' : ''}${minutes()}`;
			return /^ ?[ap]\.?m\b/i.test(after) ? english(hour) : hour > 12 || !hour ? null : `${english(hour)} o'clock`;
		default: {
			const previous = lastWord(before);
			const endings: [RegExp, string][] = [
				[/^(?:o|od|do|po|około|ok\.|koło|godz\.|godzinie|godziny)$/i, 'ej'],
				[/^(?:na|za)$/i, 'ą'],
				[/^(?:jest|była|godzina|teraz|już|)$/i, 'a']
			];
			const ending = endings.find(([after]) => after.test(previous))?.[1];
			if (!ending) return null;
			return `${polishOrdinal(hour, ending)}${minute && minute < 10 ? ' zero' : ''}${minutes()}`;
		}
	}
}

/** One of them, more of them, and in Polish what a hundredth of them is called. */
type Coin = [gender: Gender, names: string[], small?: string[]];
const MONEY: Record<string, Record<string, Coin>> = {
	it: { '€': ['m', ['euro', 'euro']], $: ['m', ['dollaro', 'dollari']], '£': ['f', ['sterlina', 'sterline']] },
	es: { '€': ['m', ['euro', 'euros']], $: ['m', ['dólar', 'dólares']], '£': ['f', ['libra', 'libras']] },
	fr: { '€': ['m', ['euro', 'euros']], $: ['m', ['dollar', 'dollars']], '£': ['f', ['livre', 'livres']] },
	de: { '€': ['m', ['Euro', 'Euro']], $: ['m', ['Dollar', 'Dollar']], '£': ['m', ['Pfund', 'Pfund']] },
	en: { '€': ['m', ['euro', 'euros']], $: ['m', ['dollar', 'dollars']], '£': ['m', ['pound', 'pounds']] },
	pl: {
		'€': ['m', ['euro', 'euro', 'euro'], ['cent', 'centy', 'centów']],
		$: ['m', ['dolar', 'dolary', 'dolarów'], ['cent', 'centy', 'centów']],
		'£': ['m', ['funt', 'funty', 'funtów'], ['pens', 'pensy', 'pensów']],
		zł: ['m', ['złoty', 'złote', 'złotych'], ['grosz', 'grosze', 'groszy']]
	}
};
const BETWEEN: Record<string, string> = { it: ' e ', es: ' con ' };

function moneyIn(amount: number, cents: number, sign: string, { before }: Around, language: string): string | null {
	const [gender, names, small = []] = MONEY[language]?.[sign] ?? [];
	if (!gender || !names || amount >= 1e9) return null;
	const cardinal = CARDINALS[language] ?? english;
	if (language === 'pl') {
		if (POLISH_CASES.test(lastWord(before))) return null;
		const one = sign === '€' && amount === 1 ? 'jedno' : cardinal(amount);
		return `${one} ${counted(amount, names)}${part(cents, `${cardinal(cents)} ${counted(cents, small)}`)}`;
	}
	if (language === 'de' && amount === 1 && GERMAN_DATIVE.test(lastWord(before))) return null;
	const isOne = amount === 1 || (language === 'fr' && !amount);
	const of = amount >= 1e6 && amount % 1e6 === 0 ? ({ it: 'di ', es: 'de ', fr: "d'" }[language] ?? '') : '';
	return `${cardinal(amount, gender)} ${of}${names[isOne ? 0 : 1]}${part(cents, cardinal(cents), BETWEEN[language])}`;
}

const DEGREES: Record<string, string[]> = {
	it: ['grado', 'gradi'],
	es: ['grado', 'grados'],
	fr: ['degré', 'degrés'],
	de: ['Grad', 'Grad'],
	en: ['degree', 'degrees'],
	pl: ['stopień', 'stopnie', 'stopni']
};
const PERCENT: Record<string, string> = {
	it: 'per cento',
	es: 'por ciento',
	fr: 'pour cent',
	de: 'Prozent',
	en: 'percent',
	pl: 'procent'
};
const COMMA: Record<string, string> = {
	it: 'virgola',
	es: 'coma',
	fr: 'virgule',
	de: 'Komma',
	en: 'point',
	pl: 'przecinek'
};

/** "3,5" */
function decimalIn(number: number, digits: string, { before }: Around, language: string): string | null {
	const cardinal = CARDINALS[language];
	if (!cardinal || (language === 'pl' && POLISH_CASES.test(lastWord(before)))) return null;
	const one = (digit: string) => cardinal(Number(digit));
	// Digit by digit in English and German, and a long tail in all of them.
	const isRead = !['en', 'de'].includes(language) && digits.length < 3 && !digits.startsWith('0');
	return `${cardinal(number)} ${COMMA[language]} ${isRead ? one(digits) : [...digits].map(one).join(' ')}`;
}

/** "15 maggio", "15. Mai", "15 maja", "May 15" */
function dayIn(day: number, hasDot: boolean, { before }: Around, language: string): string | null {
	if (day < 1 || day > 31) return null;
	const previous = lastWord(before);
	switch (language) {
		case 'it':
			return day === 1 ? 'primo' : italian(day);
		case 'es':
			return spanish(day);
		case 'fr':
			return day === 1 ? null : french(day);
		case 'de':
			if (!hasDot) return null;
			if (/^(?:am|vom|zum|beim|im|dem|den|des|ab|seit|bis)$/i.test(previous)) return germanOrdinal(day, 'en');
			return /^der$/i.test(previous) ? germanOrdinal(day, 'e') : previous ? null : germanOrdinal(day, 'er');
		case 'en':
			return `${/\bthe $/i.test(before) ? '' : 'the '}${englishOrdinal(day)} of`;
		default:
			if (/między [^.]*$/i.test(before)) return null;
			if (/^(?:jest|to|był|będzie|na)$/i.test(previous)) return polishOrdinal(day, 'y');
			return polishOrdinal(day, /^(?:po|przed)$/i.test(previous) ? 'ym' : 'ego');
	}
}

/** "2°", "2e", "2nd", "2. Stock" */
function ordinalIn(number: number, mark: string, { before, after }: Around, language: string): string | null {
	if (!number || number > 99) return null;
	switch (language) {
		case 'it':
			// "30°" can be how warm it is.
			if (mark === '°' && number > 10 && !/^(?:il|al|del|dal|nel|sul|un)$/i.test(lastWord(before))) return null;
			return italianOrdinal(number, mark === 'ª' ? 'f' : 'm');
		case 'es': {
			const word = SPANISH_ORDINALS[number];
			if (!word || !/^[ºª]$/.test(mark)) return null;
			if (mark === 'ª') return word.replace(/o$/, 'a');
			return nextWord(after) ? word.replace(/ero$/, 'er') : word;
		}
		case 'fr':
			if (number === 1) return /^er$/i.test(mark) ? 'premier' : /^(?:re|ère)$/i.test(mark) ? 'première' : null;
			return /^(?:e|ème)$/i.test(mark) ? frenchOrdinal(number) : null;
		case 'en':
			return /^(?:st|nd|rd|th)$/i.test(mark) ? englishOrdinal(number) : null;
		case 'de': {
			const previous = lastWord(before);
			if (!/^ \p{Lu}/u.test(after) || !previous) return null;
			if (/^(?:am|vom|zum|zur|beim|im|dem|den|des)$/i.test(previous)) return germanOrdinal(number, 'en');
			if (/^(?:die|das)$/i.test(previous)) return germanOrdinal(number, 'e');
			// "Ich bin 31. Und du?"
			const isSure = !/^(?:der|und|oder|(?:jed|[dms]?ein|kein|ihr|uns|eu)\p{L}*)$/iu.test(previous);
			return isSure ? `${german(number)}.` : null;
		}
		default:
			return null;
	}
}

/** "w 1980 roku", "od 1980 do 1990", "Kraków, 1980" */
function polishYear(year: number, { before, after }: Around) {
	const previous = lastWord(before);
	if (/^(?:od|do|z)$/i.test(previous)) return polishOrdinal(year, 'ego');
	if (/^(?:w|po|przed)$/i.test(previous)) return polishOrdinal(year, 'ym');
	if (/^ r(?:oku\b|\.)/.test(after)) return polishOrdinal(year, 'ego');
	if (/^rok$/i.test(previous) || /\p{Lu}\p{L}+, $/u.test(before)) return polishOrdinal(year, 'y');
	return previous ? null : polish(year);
}

// What nobody can read for certain: a telephone number, "A4", "8–10", "2:1", "15.05.1964", "007", "-5".
const LEFT = [
	/(?<![\d.,:])\d{1,4}(?:[ .]\d{2,4}){2,}(?![\d.,:]?\d)/gu,
	/\d[\d.,:]*\s?[-–−×=+]\s?\d[\d.,:]*(?:[-–−]\d+)*/gu,
	/(?<=^|[\s(])[-–−+]\d[\d.,:]*/gu,
	/(?<![\d\p{L}])\p{L}[-\p{L}\d]*\d[\p{L}\d]*/gu,
	/(?<![\d.,:]|[\dh] )0\d+(?![\d:h]|\.\d)/gu,
	/\d+(?:[.,:]\d+){2,}/gu
];
const THOUSANDS = /^\d{1,3}(?:([ .,])\d{3})(?:\1\d{3})*$/;
/** Digits in disguise, so that nothing finds them. */
const hidden = (text: string) => text.replace(/\d/g, (digit) => String.fromCharCode(0xe000 + Number(digit)));
const shown = (text: string) => text.replace(/[\ue000-\ue009]/g, (one) => String(one.charCodeAt(0) - 0xe000));

/** The line with its numbers in words, as far as it is clear in which. */
export function inWords(text: string, language: string): string {
	if (!/\d/.test(text) || !CARDINALS[language]) return text;
	const [point, comma] = language === 'en' ? ['\\.', ','] : [',', '\\.'];
	const space = ['fr', 'pl', 'es'].includes(language) ? '| \\d{3}(?: \\d{3})*' : '';
	const NUMBER = String.raw`(?<![\d\p{L}.,:])(\d{1,3}(?:(?:${comma}\d{3})+${space})(?!\d)|\d+)`;
	const END = String.raw`(?![\d\p{L}]|[.,:]\d)`;
	const amount = (digits: string) => Number(digits.replace(/\D/g, ''));

	let line = text;
	if (language === 'pl')
		line = line.replace(/(?<![\d.,:]|\d )([1-9]\d?)\.(?= (\p{Ll}+))/gu, (found, number, noun) =>
			POLISH_ENDINGS[noun] ? polishOrdinal(Number(number), POLISH_ENDINGS[noun]) : found
		);
	// "2. piętro", "am 2. und 3. Mai"
	if (['de', 'pl'].includes(language)) line = line.replace(/\d+(?=\. \p{Ll})/gu, hidden);
	for (const pattern of LEFT)
		line = line.replace(pattern, (found) => (THOUSANDS.test(found) && !found.startsWith('0') ? found : hidden(found)));
	/** Puts words where a pattern fits. What comes back empty stays as it was, whatever fits later. */
	const put = (pattern: string, say: (found: string[], around: Around) => string | null) => {
		line = line.replace(new RegExp(pattern, 'gu'), (...all) => {
			const found = all.slice(0, all.findIndex((one) => typeof one === 'number')) as string[];
			const at = all[found.length] as number;
			const around = { before: line.slice(0, at), after: line.slice(at + (found[0]?.length ?? 0)) };
			return say(found, around) ?? hidden(found[0] ?? '');
		});
	};

	const clock = (hour: string | undefined, minute = '0') => [Number(hour), Number(minute)] as const;
	const time = ([, hour, minute]: string[], around: Around) => {
		const [hours, minutes] = clock(hour, minute);
		return hours <= 24 && minutes < 60 ? timeIn(hours, minutes, around, language) : null;
	};
	const START = String.raw`(?<![\d\p{L}.,:])`;
	if (language === 'de') put(String.raw`${START}(\d{1,2})[:.](\d{2})(?: Uhr\b)`, time);
	if (language === 'fr') put(String.raw`${START}(\d{1,2}) ?h(?: ?(\d{2}))?${END}`, time);
	const before = { it: 'alle|dalle|ore|le', es: 'las', pl: 'o|godz\\.|godzinie' }[language];
	if (before) put(String.raw`(?<=(?:^|[^\p{L}])(?:${before}) )(\d{1,2})\.(\d{2})${END}`, time);
	put(String.raw`${START}(\d{1,2}):(\d{2})${END}`, time);

	const signs = Object.keys(MONEY[language] ?? {}).map((sign) => sign.replace('$', '\\$'));
	const large = String.raw`(?! ?(?:mil|bil|mld|mrd|mln|mio|mill|tys|tausend|thousand))`;
	const cents = `(?:${point}(\\d{2}))?`;
	const money = (all: string | undefined, small: string | undefined, sign: string, around: Around) =>
		moneyIn(amount(all ?? ''), Number(small ?? 0), sign, around, language);
	put(`(${signs.join('|')}) ?${NUMBER.replace(/^\(\?<![^)]*\)/, '')}${cents}${END}${large}`, ([, sign = '', all, small], around) =>
		money(all, small, sign, around)
	);
	// "$1.5 million"
	if (language === 'en')
		put(
			`([€$£]) ?(\\d+(?:\\.\\d+)?) (thousand|million|billion)(?!\\p{L})`,
			([, sign = '', all, size]) => `${all} ${size} ${MONEY.en?.[sign]?.[1][1]}`
		);
	put(`${NUMBER}${cents} ?(${signs.join('|')})(?!\\p{L})`, ([, all, small, sign = ''], around) => money(all, small, sign, around));
	put(`${NUMBER}${point}(\\d{2}) euros?(?!\\p{L})`, ([, all, small], around) => money(all, small, '€', around));

	put(`${NUMBER}(?:${point}(\\d{1,2}))? ?%`, ([, all = '', digits], around) => {
		if (language === 'pl' && POLISH_CASES.test(lastWord(around.before))) return null;
		const number = digits
			? decimalIn(amount(all), digits, around, language)
			: CARDINALS[language]?.(amount(all), language === 'de' ? 'm' : 'alone');
		return number ? `${number} ${PERCENT[language]}` : null;
	});

	put(`${NUMBER} ?°(C?)(?!\\p{L})`, ([found = '', all, celsius], around) => {
		const number = amount(all ?? '');
		const isBeforeNoun = nextWord(around.after) && formOf(around, 'it') !== 'alone';
		if (language === 'it' && !celsius && (number <= 10 || isBeforeNoun)) return ordinalIn(number, '°', around, 'it');
		if (language === 'pl' && POLISH_CASES.test(lastWord(around.before))) return null;
		const names = DEGREES[language] ?? [];
		const name = language === 'pl' ? counted(number, names) : names[number === 1 ? 0 : 1];
		return `${CARDINALS[language]?.(number, 'm') ?? found} ${name}`;
	});
	const marks = { it: '[ºª]', es: '\\.?[ºª]', fr: 'er|re|ère|ème|e', en: 'st|nd|rd|th' }[language];
	if (marks)
		put(String.raw`${START}(\d{1,2})(${marks})(?!\p{L})`, ([, number, mark = ''], around) =>
			ordinalIn(Number(number), mark.replace('.', ''), around, language)
		);
	if (language === 'de')
		put(String.raw`${START}(\d{1,2})\.(?= \p{Lu})`, ([, day], around) =>
			isMonth(around.after, 'de') ? dayIn(Number(day), true, around, 'de') : ordinalIn(Number(day), '.', around, 'de')
		);
	if (language === 'en')
		put(`(?<=(?:${MONTHS.en?.replaceAll(' ', '|')}) )(\\d{1,2})${END}`, ([, day]) =>
			Number(day) <= 31 ? englishOrdinal(Number(day)) : null
		);
	if (language === 'pl') {
		const year = String.raw`(1[1-9]\d{2}|20\d{2})${END}(?:( r\.)|(?= roku\b| (?:do|i|a)\b|(?! \p{L})))`;
		put(START + year, ([, digits, short], around) => {
			const words = polishYear(Number(digits), short ? { ...around, after: ' roku' } : around);
			return words && words + (short ? ` roku${around.after ? '' : '.'}` : '');
		});
	}

	put(`${NUMBER}${point}(\\d+)${END}`, ([, all = '', digits = ''], around) => decimalIn(amount(all), digits, around, language));
	put(`${NUMBER}${END}`, ([, all = ''], around) => {
		if (/^\d{1,2}$/.test(all) && isMonth(around.after, language)) return dayIn(Number(all), false, around, language);
		return whole(amount(all), around, language, /^\d{4}$/.test(all));
	});
	// "8-10 €", "5 milioni di €"
	const name = (_: string, sign: string) => ` ${MONEY[language]?.[sign]?.[1].at(-1)}`;
	const words = shown(line).replace(/(?<=[\d\p{L}]) ?([€£])(?!\p{L}|\d)/gu, name);
	return /^\d/.test(text) ? words.charAt(0).toUpperCase() + words.slice(1) : words;
}
