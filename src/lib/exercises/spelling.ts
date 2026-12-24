// What compare.ts has to know about each language: how the same word can be written, what can be said
// in a shorter way, and which words are easily mistaken for each other.

export type Token = {
	/** For comparing: without capitals and marks, and in one of several spellings. */
	key: string;
	raw: string;
	start: number;
	end: number;
};

/** Words with spaces or line breaks between them. */
const wordList = (words: string) => new Set(words.trim().split(/\s+/));

export const APOSTROPHE = /['’‘ʼ`´′]/gu;
/** Words in French and Italian end where an apostrophe is: l’eau. */
const ELIDES = new Set(['fr', 'it']);
/** Hidden signs, such as where a long word may be cut. */
const UNSEEN = /[\u00ad\u200b-\u200f\u2060\ufeff]/gu;

/** The stroke of "ł" is not a mark of its own to Unicode. */
export const withoutAccents = (key: string) =>
	key.normalize('NFD').replace(/\p{M}/gu, '').replace(/ł/g, 'l').normalize('NFC');
const UMLAUTS: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' };
/** How German is written where these letters are missing. */
export const spelledOut = (key: string) => key.replace(/[äöüß]/g, (letter) => UMLAUTS[letter] ?? letter);

type Rule = [pattern: RegExp, same: string];
/** Two ways to spell the same word, made into one of them. */
const SPELLINGS: Record<string, Rule[]> = {
	en: [
		[/(?<=[a-z]{3})our(?=(?:s|ed|ing|ful|ites?|hood|able|al|less|er|ers)?$)/, 'or'],
		[/(?<=[a-z]{3})is(?=(?:e|es|ed|ing|er|ers|ations?)$)/, 'iz'],
		[/(?<=[a-z]{3})ys(?=(?:e|es|ed|ing)$)/, 'yz'],
		[/(?<=^(?:thea|cen|me|li|kilome|centime|millime))tre(?=s?$)/, 'ter'],
		[/(?<=^(?:travel|cancel|model|label|level|signal|counsel|fuel|quarrel|marvel))l(?=ed$|ing$|ers?$)/, ''],
		[/^grey(?=s?$)/, 'gray'],
		[/^programme(?=s?$)/, 'program'],
		[/^cheque(?=s?$)/, 'check'],
		[/^(defen|offen|licen)ce(?=s?$)/, '$1se'],
		[/^practiz(?=(?:e|es|ed|ing)$)/, 'practic'],
		[/^tyre(?=s?$)/, 'tire'],
		[/^pyjamas$/, 'pajamas'],
		[/^aeroplane(?=s?$)/, 'airplane'],
		[/^jewellery$/, 'jewelry'],
		[/^(catalog|dialog)ue(?=s?$)/, '$1'],
		[/^(skil|fulfil|enrol|instal)l(?=ful$|ment$|s?$)/, '$1'],
		[/^(learn|dream|burn|spoil)t$/, '$1ed'],
		[/^(spel|smel)t$/, '$1led'],
		[/^(toward|afterward|backward|forward)s$/, '$1']
	],
	es: [
		[/^sólo$/, 'solo'],
		[/^é(?=st[aeo]s?$|s[aeo]s?$)/, 'e'],
		[/^aquél(?=$|l[ao]s?$)/, 'aquel'],
		[/^guión$/, 'guion']
	],
	fr: [
		[/^évén/, 'évèn'],
		[/^ognon(?=s?$)/, 'oignon'],
		[/^clef(?=s?$)/, 'clé']
	]
};

/** Since 1990 nobody has to write "connaître", but these would be other words without it. */
const NEEDS_CIRCUMFLEX = /^(?:(?:[dms]|cr)ûr?e?s?|jeûne.*|croît|(?:f|e|p|s|cr)ût|(?:f|v|d|m|pr)ît)$/;

export const keyOf = (word: string, language: string) => {
	const key = word
		// Before the next step, which makes a space of some of them.
		.replace(APOSTROPHE, "'")
		.normalize('NFKC')
		.toLowerCase()
		.replace(/^'+|'+$/g, '')
		// Hardly any keyboard has them.
		.replace(/œ/g, 'oe')
		.replace(/æ/g, 'ae')
		.replace(/^ok(?:a|e)y$/, 'ok');
	const isOld = language === 'fr' && !NEEDS_CIRCUMFLEX.test(key);
	const one = (SPELLINGS[language] ?? []).reduce(
		(text, [pattern, same]) => text.replace(pattern, same),
		isOld ? key.replaceAll('î', 'i').replaceAll('û', 'u') : key
	);
	// Only in English a word can be another one without it: "we're" and "were".
	return language === 'en' ? one : one.replaceAll("'", '');
};

/** The text as it is compared, so that places in it are the same everywhere. */
export const plain = (text: string) => text.replace(UNSEEN, '').normalize('NFC');

export function tokensOf(text: string, language: string): Token[] {
	const word = ELIDES.has(language)
		? /\p{N}+|[\p{L}\p{M}]+['’‘ʼ`´′]?/gu
		: /\p{N}+|[\p{L}\p{M}]+(?:['’‘ʼ`´′][\p{L}\p{M}]+)*['’‘ʼ`´′]?/gu;
	return [...text.matchAll(word)].map(({ 0: raw, index }) => ({
		...{ key: keyOf(raw, language), raw, start: index, end: index + raw.length }
	}));
}

/** Other words for some of the tokens that say the same. */
export type Alternative = {
	at: number;
	span: number;
	keys: string[];
	/** It is not quite the same, or nobody can tell, so what was meant is shown. */
	isLoose?: boolean;
};

const CLITICS: Record<string, string[]> = {
	...{ m: ['am'], re: ['are'], ve: ['have'], ll: ['will'], d: ['would', 'had'], s: ['is', 'has'] }
};
const NOT: Record<string, string> = { ca: 'can', wo: 'will', sha: 'shall', ai: 'is' };
const SHORT_EN: Record<string, string[]> = {
	...{ cannot: ['can', 'not'], gonna: ['going', 'to'], wanna: ['want', 'to'], gotta: ['got', 'to'] },
	...{ "let's": ['let', 'us'], "'cause": ['because'], cause: ['because'] }
};
/** "Ana's" is more often what she has than what she is. */
const IS_THERE = wordList(`
	i you he she it we they that this there here who what where when why how one everybody
	everyone somebody someone nobody everything something nothing
`);
const SUBJECTS = wordList('i you he she it we they');

/** "he'd've" as "he would have" and "he had have". */
function longEnglish(key: string): string[][] {
	const [first = '', ...rest] = key.split("'");
	let found: string[][] = [[first]];
	for (const [index, part] of rest.entries()) {
		if (part === 't' && index === 0 && first.endsWith('n')) {
			const verb = first === 'can' ? 'can' : (NOT[first.slice(0, -1)] ?? first.slice(0, -1));
			found = [[verb, 'not']];
			continue;
		}
		const long = CLITICS[part];
		if (!long) return [];
		found = found.flatMap((words) => long.map((word) => [...words, word]));
	}
	return rest.length ? found : [];
}

/** "ins" is as good as "in das"; "in dem" for "im" sounds like pointing at something. */
const SHORT_DE = new Map(
	[
		...['in ins im', 'an ans am', 'auf aufs', 'für fürs', 'um ums', 'durch durchs', 'über übers'],
		...['unter unters', 'vor vors', 'bei beim', 'von vom', 'zu zum zur']
	].flatMap((forms) => {
		const [long = '', ...short] = forms.split(' ');
		const article = { s: 'das', m: 'dem', r: 'der' };
		return short.map((one): [string, string[]] => [
			one,
			[long, article[one.at(-1) as keyof typeof article]]
		]);
	})
);
const WITH_ES = /^(geht|gibt|ist|hat|war|wird|hab|kann|will|macht|tut|stimmt)s$/;
/** Words that only lose their vowel before another one, so "dove è" is as good as "dov’è". */
const ELIDED_IT: Record<string, string> = { dov: 'dove', com: 'come', quand: 'quando', anch: 'anche', d: 'di' };
/** "z mną" is easily said for "ze mną", and everybody understands it. */
const WITH_E_PL = /^(?:z|w|od|nad|pod|przed|bez)e$/;
const WITH_ACCENT: Record<string, string[]> = { a: ['à'], e: ['è', 'é'], i: ['ì'], o: ['ò'], u: ['ù'] };

export function alternativesOf(tokens: Token[], language: string): Alternative[] {
	return tokens.flatMap(({ key, raw }, at): Alternative[] => {
		const as = (keys: string[], more: Partial<Alternative> = {}) => ({ at, span: 1, keys, ...more });
		const isCut = /['’‘ʼ`´′]$/u.test(raw);
		switch (language) {
			case 'en': {
				const short = Object.hasOwn(SHORT_EN, key) ? SHORT_EN[key] : undefined;
				if (short) return [as(short)];
				const [first = '', clitic] = key.split("'");
				const isLoose = clitic === 's' && !IS_THERE.has(first);
				const next = tokens[at + 1]?.key ?? '';
				return longEnglish(key).flatMap((keys) => [
					as(keys, { isLoose }),
					// "Aren't you" and "Are you not"
					...(keys[1] === 'not' && SUBJECTS.has(next)
						? [as([keys[0] ?? '', next, 'not'], { span: 2 })]
						: [])
				]);
			}
			case 'de': {
				const short = SHORT_DE.get(key);
				if (short) return [as(short, { isLoose: !key.endsWith('s') })];
				if (key === 'hab') return [as(['habe'])];
				const verb = /^(.+)['’‘ʼ`´′]s$/u.exec(raw)?.[1] ?? WITH_ES.exec(key)?.[1];
				if (verb) {
					const own = keyOf(verb, language);
					return [as([own, 'es']), ...(own === 'hab' ? [as(['habe', 'es'])] : [])];
				}
				return isCut ? [as([`${key}e`])] : [];
			}
			case 'it': {
				if (!isCut) return [];
				const long = Object.hasOwn(ELIDED_IT, key) ? ELIDED_IT[key] : undefined;
				if (long) return [as([long])];
				const accents = WITH_ACCENT[key.at(-1) ?? ''] ?? [];
				return accents.map((vowel) => as([key.slice(0, -1) + vowel]));
			}
			case 'pl':
				return WITH_E_PL.test(key) ? [as([key.slice(0, -1)], { isLoose: true })] : [];
			default:
				return [];
		}
	});
}

/** "un’amico" is for women, and "qual’è" is not written like that. */
const isCutAmiss = (one: Token, other: Token) =>
	one.key === other.key && /^(?:un|qual)$/.test(one.key) && one.raw.length !== other.raw.length;
/** "A bientôt", as many people and keyboards leave the accent of a capital out. */
const isPlainCapital = (yours: Token, right: Token) =>
	/^[AEIOUC]/.test(yours.raw) &&
	yours.key.slice(1) === right.key.slice(1) &&
	withoutAccents(right.key[0] ?? '') === yours.key[0];

/** What two tokens say about each other beyond their keys. */
export function tokenFit(yours: Token, right: Token, language: string) {
	if (language === 'it' && isCutAmiss(yours, right)) return 'slip';
	if (language === 'fr' && isPlainCapital(yours, right)) return 'same';
	return null;
}

type Pronoun = {
	/** Those with the same are as good as each other. */
	who: string;
	/** Endings that a verb does not have after it. */
	never: RegExp;
};
const pronouns = (list: [words: string, never: RegExp][]) =>
	new Map<string, Pronoun>(
		list.flatMap(([words, never]) =>
			words.split(' ').map((word) => [word, { who: word.replace(/otr[oa]s$/, 'otros'), never }] as const)
		)
	);
/** "hizo", "dijo" and "tuvo" are not said about oneself. */
const NOT_ME = '(?<!iz|us|ij|uv|ud|is|in|up|uj)o';
/** What is said about oneself. Other words end in "-em" too: "wieczorem". */
const I_PL = 'ę|am|łem|jestem|jem|[mw]iem';
const PRONOUNS: Record<string, Map<string, Pronoun>> = {
	es: pronouns([
		['yo', /(?:mos|as|es|is|an|en|ó)$/],
		['tú', new RegExp(`(?:mos|${NOT_ME}|oy|an|en|[éíó])$`)],
		['él ella usted', new RegExp(`(?:mos|as|es|ste|${NOT_ME}|oy|an|en|í)$`)],
		['nosotros nosotras', new RegExp(`(?:(?<!m)os|as|es|${NOT_ME}|oy|an|en|[éíó])$`)],
		['vosotros vosotras', new RegExp(`(?:mos|as|${NOT_ME}|oy|an|en)$`)],
		['ellos ellas ustedes', new RegExp(`(?:mos|as|es|${NOT_ME}|oy)$`)]
	]),
	it: pronouns([
		['io', /(?:mo|[aei]te|no)$/],
		['tu', /(?:o|[aei]te)$/],
		['lui lei', /(?:o|[aei]te)$/],
		['noi', /(?:(?<!m)o|[aei]te)$/],
		['voi', /o$/],
		['loro', /(?:(?<!n)o|[aei]te)$/]
	]),
	pl: pronouns([
		['ja', /(?:sz|my|cie|ł|li|ły|ł[ao]|ł[ae]ś)$/],
		['ty', new RegExp(`(?:${I_PL}|[aeiy]my|cie|ją|ł|li|ły|ł[ao])$`)],
		['on', new RegExp(`(?:${I_PL}|sz|[aeiy]my|cie|ją|li|ły|ł[ao]|ł[ae]ś)$`)],
		['ona', new RegExp(`(?:${I_PL}|sz|[aeiy]my|cie|ją|li|ły|ł|ło|ł[ae]ś)$`)],
		['ono', new RegExp(`(?:${I_PL}|sz|[aeiy]my|cie|ją|li|ły|ł|ła|ł[ae]ś)$`)],
		['my', new RegExp(`(?:${I_PL}|sz|cie|ją|ł|ł[ao]|ł[ae]ś)$`)],
		['wy', new RegExp(`(?:${I_PL}|sz|[aeiy]my|ją|ł|ł[ao]|ł[ae]ś)$`)],
		['oni', new RegExp(`(?:${I_PL}|sz|[aeiy]my|cie|ł|ł[aoy]|ł[ae]ś)$`)],
		['one', new RegExp(`(?:${I_PL}|sz|[aeiy]my|cie|ł|ł[ao]|li|ł[ae]ś)$`)]
	])
};
/** May stand between the pronoun and its verb. */
const BETWEEN: Record<string, Set<string>> = {
	es: wordList('no me te se lo la le los las les nos os ya'),
	it: wordList('non mi ti si lo la li le ci vi ne gli già'),
	pl: wordList('nie się mi ci mu go ją je ich im nam wam was nas cię mnie to już tu tam by')
};
/** Neither, whatever they end in. */
const NO_VERB: Record<string, Set<string>> = {
	es: wordList(`
		también tampoco solo antes después entonces además quizás nunca siempre mismo misma
		mismos mismas todos todas dos tres creo bien en con sin y o pues jueves martes lunes
		viernes miércoles
	`),
	it: wordList(`
		anche neanche spesso solo stesso stessa sempre adesso dopo subito certo intanto quando
		se e o ho però
	`),
	pl: wordList(`
		też także również sam sama samo sami same i a ale oraz lub czy teraz zaraz zawsze nigdy
		często czasem czasami potem razem wtedy tylko chyba naprawdę trochę bardzo dzisiaj dziś
		jutro wczoraj codziennie właśnie jeszcze najpierw zwykle z ze w we na do od po o u za przed
		bez dla ten tę tą
	`)
};
const PREPOSITIONS = wordList(`
	a de con para por sin en sobre contra hacia entre según ante tras di da per su tra fra senza
	verso
`);

export type Spare = { at: number; who: string; isWrong: boolean };
/** Pronouns that can be left out, as the verb says who is meant, and whether the verb agrees. */
export function sparePronouns(tokens: Token[], language: string): Spare[] {
	const known = PRONOUNS[language];
	if (!known) return [];
	return tokens.flatMap(({ key }, at) => {
		const verb = tokens.slice(at + 1).find((token) => !BETWEEN[language]?.has(token.key))?.key;
		// "tu vives", as the accent is easily forgotten.
		const isPlainTu = language === 'es' && key === 'tu' && verb?.endsWith('s');
		const pronoun = known.get(isPlainTu ? 'tú' : key);
		if (!verb || !pronoun || PREPOSITIONS.has(tokens[at - 1]?.key ?? '')) return [];
		const isVerb = !NO_VERB[language]?.has(verb);
		// "Yo también" says nothing without it.
		if (!isVerb && tokens.length - at <= 2) return [];
		return [{ at, who: pronoun.who, isWrong: isVerb && pronoun.never.test(verb) }];
	});
}


/** Around a note, where they say nothing: "a las 8:30 h", "la estación". */
export const FILLERS: Record<string, Set<string>> = {
	en: wordList('at the a an on in of to it is its o clock pounds euros dollars'),
	es: wordList('a las la el los en de del al por es son un una euros euro h horas'),
	fr: wordList('à a le la les l en de du des d au aux c est euros euro h heures heure'),
	de: wordList('um am im in an der die das den dem ein eine es ist euro uhr h'),
	it: wordList('a alle all la le il lo i gli in di del della è sono un una euro h ore'),
	pl: wordList('o w we na do od po z ze za to jest są zł złoty złote złotych euro h godz godzina godzinie')
};
/** They say no more about a time that is noted without them, but not the same as each other. */
export const DAY_PARTS = wordList(`
	morning afternoon evening night am pm mañana tarde noche matin midi soir nuit
	morgens vormittags mittags nachmittags abends nachts mattina pomeriggio sera notte
	rano południe południu południem popołudniu wieczór wieczorem noc nocy
`);
/** With these around it, a note says something else. */
export const TURNS = wordList(`
	no not nor non ni nicht kein keine pas or o ou oder sino but pero mais aber ma sin without
	ohne sans senza nie ani bez albo lub czy ale
`);

/** Ends of forms that differ in a letter and are not typing mistakes, without accents. */
const ENDINGS: Record<string, Set<string>> = {
	es: wordList(`
		o as a amos emos imos ais eis is an en e es i iste iste io ia ias iamos iais ian aba
		abas abamos abais aban aste aron ieron ara aras aramos aran are aremos areis eria eremos
		iria iremos ieramos ido ida ado ada ando iendo
	`),
	fr: wordList(`
		e es ons ez ent ais ait ions iez aient ai as a er ee es ees erai eras era erons erez
		eront erais erait erions eriez eraient is it issons issez issent issions issiez rons
		rions rez riez
	`),
	it: wordList(`
		o i a e iamo amo emo imo ate ete ite ano ono avo avi ava avamo avate avano evo evi eva
		evamo evate evano ivo ivi iva ivamo ivate ivano ai asti ammo aste arono ei esti emmo
		este erono ii isti immo iste irono ero erai era eremo erete eranno erei eresti erebbe
		eremmo ereste erebbero iro irai ira iremo irete iranno irei iresti iremmo ireste
	`),
	de: wordList('e st est t et en te test ten tet ete eten er em es ere eren eres'),
	pl: wordList(`
		a e i y o u em am om ami kami ach ow owi owie ej ego emu ym im ymi imi ych ich
		esz isz ysz asz emy imy ymy amy ecie icie ycie acie cie jcie aja c l la lo li ly
		lem lam les las lismy lysmy liscie lyscie lbym labym lbys labys lby laby
	`)
};

/** Whether two words are forms of one: "vivimos" and "vivíamos". Both without accents. */
export function areForms(one: string, other: string, language: string) {
	const endings = ENDINGS[language];
	if (!endings || one === other) return false;
	let shared = 0;
	while (shared < Math.min(one.length, other.length) && one[shared] === other[shared]) shared++;
	const longer = one.length > other.length ? one : other;
	// A key that was pressed twice.
	if (/[aeiou]/.test(longer[shared] ?? '') && longer[shared] === longer[shared - 1]) return false;
	for (let stem = shared; stem >= 2; stem--)
		if (endings.has(one.slice(stem)) && endings.has(other.slice(stem))) return true;
	return false;
}

/** Words that are a slip away from each other and both exist. */
const CONFUSABLE: Record<string, string> = {
	pl: 'karta krata, karty kraty, kartę kratę, mieszkanie mieszanie',
	en: [
		'quite quiet, trail trial, angel angle, diner dinner, later latter, hoping hopping',
		'staring starring, though through, through thorough, fiend friend, desert dessert',
		'bother brother, planed planned, tired tried, united untied, singing signing',
		'casual causal, dairy diary, martial marital, loosing losing, stripped striped',
		'scared scarred, window widow, beast breast'
	].join(', '),
	es: [
		'cuarto cuatro, cocina cochina, mercado marcado, pescado pecado, consejo conejo'
	].join(', '),
	fr: [
		'poison poisson, cousin coussin, désert dessert, vielle vieille, apprendre appendre',
		'attendre atteindre'
	].join(', '),
	de: [
		'kirsche kirche, rasen rassen, stehlen stellen, bienen birnen, leider lieder, wider wieder',
		'fühlen füllen, bieten bitten, liegen legen, lieben leben, zahlen zählen, drucken drücken',
		'kuchen küchen, mutter mütter, tochter töchter, bruder brüder, vater väter, apfel äpfel',
		'garten gärten, vogel vögel, laden läden, mantel mäntel, fordern fördern, schwul schwül'
	].join(', '),
	it: [
		'capelli cappelli, capello cappello, cammino camino, copia coppia, stesa stessa'
	].join(', ')
};
/** "ich hatte" was, "ich hätte" would be. */
const WOULD_DE = `
	hatte wurde konnte musste durfte mochte wusste brachte dachte
`
	.trim()
	.split(/\s+/).flatMap((past) =>
	['', 'n', 'st', 't'].map((ending) => {
		const form = past + ending;
		return `${form} ${form.replace(/[aou]/, (vowel) => ({ a: 'ä', o: 'ö', u: 'ü' })[vowel] ?? vowel)}`;
	})
);
/** An umlaut makes another word, while other accents are only forgotten. */
const confusedKey = (key: string, language: string) => (language === 'de' ? key : withoutAccents(key));
const pairsOf = (list: string, language: string) =>
	list.split(', ').flatMap((pair) => {
		const keys = pair.split(' ').map((word) => confusedKey(keyOf(word, language), language));
		const [one = '', other = ''] = keys;
		return [`${one} ${other}`, `${other} ${one}`];
	});
const CONFUSED: Record<string, Set<string>> = Object.fromEntries(
	Object.entries(CONFUSABLE).map(([language, list]) => [
		language,
		new Set(pairsOf(language === 'de' ? [list, ...WOULD_DE].join(', ') : list, language))
	])
);

/** What makes another verb of a Polish one, or its other aspect: "robić" and "zrobić". */
const PREFIX_PL = /^(?:przy|prze|pod|roz|nad|od|ob|wy|za|na|po|do|we|[zsuow])/;
/** There is a verb with "przy" and one with "prze". In others, such as "przepraszam", it is a slip. */
const PRZE_PRZY = /^prz[ey](?:j(?:e[cdtz]|a(?:zd|d|c$|l)|[dsm])|chod|sz[el]|nos|ni[eo]s|wi[eo][sz]|woz|pis|prowadz|staw|trzym|bieg)/;
const VERB_PL = /(?:[aeiouy]c|[ai]?l(?:[aoy]|[ea][ms])?|li)$/;

/**
 * Whether two Polish verbs are as near to each other as a slip and still say something else: that
 * something was done or used to be done ("spotkałem", "spotykałem"), or something else altogether
 * ("opowiadać", "odpowiadać"). Both without accents.
 */
function areOtherVerbs(one: string, other: string) {
	if (one === other) return false;
	const [short, long] = one.length < other.length ? [one, other] : [other, one];
	if (/^[zsuow]/.test(long) && long.slice(1) === short) return true;
	const [a, b] = [one.replace(PREFIX_PL, ''), other.replace(PREFIX_PL, '')];
	if (a === b && a !== one && b !== other) return !/^prz/.test(one) || PRZE_PRZY.test(one);
	// "wysłać" and "wysyłać", "zapomniał" and "zapominał"
	if (!VERB_PL.test(one) || !VERB_PL.test(other)) return false;
	const at = [...long].findIndex((letter, index) => letter !== short[index]);
	return (
		(long[at] === 'y' && long.slice(0, at) + long.slice(at + 1) === short) ||
		one.replace('mni', 'min') === other.replace('mni', 'min')
	);
}

export const areConfused = (one: string, other: string, language: string) =>
	(CONFUSED[language]?.has(`${confusedKey(one, language)} ${confusedKey(other, language)}`) ?? false) ||
	(language === 'pl' && areOtherVerbs(withoutAccents(one), withoutAccents(other)));
