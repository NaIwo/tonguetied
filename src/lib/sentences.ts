// Where the sentences of a text begin. `Intl.Segmenter` takes the dot of "dott. Bianchi" for the end
// of one, and what is said for another one than who says it: «Chi è?» | chiede Anna. Read aloud, both
// sound as if somebody had been cut off.

/** Behind these a sentence goes on, or nobody could tell. Two sentences in one go do no harm. */
const SHORTENED: Record<string, string> = {
	de: 'Dr Prof Hr Fr Frl St Nr Str Tel Abb Abs Bd Kap bzw ca evtl ggf vgl sog geb gest inkl usw etc Mio Mrd Std Min',
	en: 'Mr Mrs Ms Mx Dr Prof St Jr Sr Rev Hon Gov Sen Rep Gen Col Capt Lt Sgt Mt Ave Rd vs etc approx vol pp Inc Ltd Corp',
	es: 'EE Sr Sra Srta Sres Dr Dra Prof Profa Lic Ing Arq Gral Ud Uds Vd Vds Av Avda Sto Sta St Cía etc pág págs núm art cap ej vol tel aprox',
	fr: 'Dr Pr Me St Ste Mgr Cie av apr env etc ex chap art vol tél bd boul',
	it: 'sig sigg dott prof avv ing geom arch rag on gen col cap mons ecc es pag pagg art vol tel nr sec fig',
	pl: 'dr prof hab inż mgr gen płk ks św ul al pl os nr str tel godz ok tys mln mld np tzn tzw itd itp im red pt zob por ur zm m.in',
	pt: 'Sr Sra Dr Dra Prof Profa Eng Av Sto Sta St etc pág núm art cap vol tel aprox'
};
const words = (list: string) => new Set(list.split(' ').flatMap((word) => [word, word[0]?.toUpperCase() + word.slice(1)]));
const KNOWN = Object.fromEntries(Object.entries(SHORTENED).map(([language, list]) => [language, words(list)]));

/** The last word, if it ends with a dot, without the dot. */
const LAST = /(?:^|[\s("'’«„“¿¡—–-])([\p{L}\p{M}.]*\p{L}\p{M}*)\.\s*$/u;
/** "J. R. R. Tolkien", "z. B.", "p. m." */
const INITIAL = /^(?:\p{Lu}|[abdhioprsuvz])$/u;
/** "Am 3. Mai", which other languages write without the dot. */
const COUNTED = /(?:^|\s)\d{1,2}\.\s*$/;
const COUNTS = new Set(['de', 'pl', 'cs', 'da', 'fi', 'hu', 'nb', 'no', 'sk', 'sl', 'hr', 'tr']);

/** Whether a text ends with a dot that is no full stop. */
export function isShortened(text: string, language: string) {
	const last = LAST.exec(text.slice(-30))?.[1];
	if (last) return INITIAL.test(last) || Boolean(KNOWN[language]?.has(last));
	return COUNTS.has(language) && COUNTED.test(text.slice(-10));
}

/** What comes next is about what was just said: "– chiede Rossi", or the end of a bracket. */
const GOES_ON = /^[\s—–»«”“"’')\]]*\p{Ll}/u;
/** Whatever is put together stays shorter, so that a voice can still take it in one go. */
const LONGEST = 500;

const PAIRS = [/[«»]/g, /[„“”]/g];
/** What closes a bracket or a quotation and ended up in front of the next sentence: « Oui ! » */
const CLOSING = /^\s*(?:[)\]]|([»«”“])(?![\p{L}\p{N}¿¡]))[.,;]?\s*/u;

export type Sentence = { index: number; segment: string };

/** All of a text, sentence by sentence, with the spaces behind them. */
export function sentencesOf(text: string, language: string): Sentence[] {
	const found: Sentence[] = [];
	/** Whether a quotation has begun and not ended, with either kind of marks. */
	const isOpen = PAIRS.map(() => false);
	const closing = (next: string) => {
		const match = CLOSING.exec(next);
		if (!match) return 0;
		const [all, mark] = match;
		return !mark || PAIRS.some((pair, index) => isOpen[index] && mark.search(pair) === 0) ? all.length : 0;
	};
	for (const { segment, index } of new Intl.Segmenter(language, { granularity: 'sentence' }).segment(text)) {
		const last = found.at(-1);
		const taken = closing(segment);
		for (const [at, pair] of PAIRS.entries())
			if ((segment.match(pair)?.length ?? 0) % 2) isOpen[at] = !isOpen[at];
		// A line of a poem or of a list ends where it ends.
		if (!last || last.segment.endsWith('\n') || last.segment.length + segment.length > LONGEST) {
			found.push({ index, segment });
			continue;
		}
		last.segment += segment.slice(0, taken);
		const rest = segment.slice(taken);
		if (GOES_ON.test(rest) || isShortened(last.segment, language)) last.segment += rest;
		else if (rest) found.push({ index: index + taken, segment: rest });
	}
	return found;
}
