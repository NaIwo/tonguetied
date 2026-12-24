// Pairs of words that differ in one sound only, for the sounds that people with another first language
// mix up. They are for practice, in the languages that have some; what any word is mixed up with, see mix-ups.ts.
import type { HeardSound } from '../../pronunciation.ts';

type Pairs = {
	contrast: string;
	/** First languages in which the two sounds are not apart, or one of them is missing. */
	hardFor: string;
	/** The one with the sound in question first, then what it becomes. */
	pairs: [string, string][];
};

const PAIRS: Record<string, Pairs[]> = {
	en: [
		{ contrast: 'en-ee-i', hardFor: 'es fr it pl', pairs: [['sheep', 'ship'], ['leave', 'live'], ['seat', 'sit'], ['feel', 'fill']] },
		{ contrast: 'en-a-e', hardFor: 'de es fr it pl', pairs: [['bad', 'bed'], ['man', 'men'], ['sad', 'said'], ['pan', 'pen']] },
		{ contrast: 'en-a-u', hardFor: 'de es fr it pl', pairs: [['cat', 'cut'], ['hat', 'hut'], ['cap', 'cup'], ['bag', 'bug']] },
		{ contrast: 'en-th-t', hardFor: 'de fr it pl', pairs: [['three', 'tree'], ['thank', 'tank'], ['thin', 'tin'], ['both', 'boat']] },
		{ contrast: 'en-th-s', hardFor: 'de fr it pl', pairs: [['think', 'sink'], ['thick', 'sick'], ['mouth', 'mouse'], ['path', 'pass']] },
		{ contrast: 'en-w-v', hardFor: 'de pl', pairs: [['west', 'vest'], ['wine', 'vine'], ['wet', 'vet']] },
		{ contrast: 'en-final-voice', hardFor: 'de pl', pairs: [['bag', 'back'], ['eyes', 'ice'], ['leave', 'leaf'], ['bed', 'bet']] },
		{ contrast: 'en-ng', hardFor: 'es fr it pl', pairs: [['sing', 'sink'], ['thing', 'think'], ['wing', 'wink'], ['bang', 'bank']] },
		{ contrast: 'en-h', hardFor: 'fr it', pairs: [['hair', 'air'], ['heart', 'art'], ['hill', 'ill'], ['hear', 'ear']] }
	],
	es: [
		{ contrast: 'es-rr', hardFor: 'de en fr pl', pairs: [['perro', 'pero'], ['carro', 'caro'], ['cerro', 'cero'], ['corro', 'coro']] },
		{ contrast: 'es-ny', hardFor: 'de en', pairs: [['uña', 'una'], ['caña', 'cana'], ['soñar', 'sonar'], ['peña', 'pena']] },
		{ contrast: 'es-e-i', hardFor: 'en', pairs: [['peso', 'piso'], ['mesa', 'misa'], ['pesar', 'pisar']] },
		{ contrast: 'es-p-b', hardFor: 'de en', pairs: [['peso', 'beso'], ['pata', 'bata'], ['poca', 'boca'], ['pino', 'vino']] }
	],
	de: [
		{ contrast: 'de-ü-u', hardFor: 'en es it pl', pairs: [['Brüder', 'Bruder'], ['Mütter', 'Mutter'], ['würde', 'wurde'], ['drücken', 'drucken']] },
		{ contrast: 'de-ö-o', hardFor: 'en es it pl', pairs: [['schön', 'schon'], ['Töchter', 'Tochter'], ['Vögel', 'Vogel'], ['Größe', 'große']] },
		{ contrast: 'de-ü-i', hardFor: 'en es it pl', pairs: [['für', 'vier'], ['Tür', 'Tier'], ['spülen', 'spielen'], ['müssen', 'missen']] },
		{ contrast: 'de-long', hardFor: 'es fr it pl', pairs: [['Staat', 'Stadt'], ['beten', 'Betten'], ['Miete', 'Mitte'], ['ihnen', 'innen']] },
		{ contrast: 'de-ich-sch', hardFor: 'en es fr it pl', pairs: [['Kirche', 'Kirsche'], ['wichen', 'wischen'], ['Löcher', 'Löscher']] },
		{ contrast: 'de-h-none', hardFor: 'es fr it', pairs: [['Haus', 'aus'], ['Hund', 'und'], ['halt', 'alt'], ['heiß', 'Eis']] }
	],
	fr: [
		{ contrast: 'fr-u-ou', hardFor: 'en es it pl', pairs: [['tu', 'tout'], ['rue', 'roue'], ['vu', 'vous'], ['dessus', 'dessous']] },
		{ contrast: 'fr-in-en', hardFor: 'de en es it pl', pairs: [['vin', 'vent'], ['bain', 'banc'], ['pain', 'pan']] },
		{ contrast: 'fr-on-en', hardFor: 'de en es it pl', pairs: [['blond', 'blanc'], ['bon', 'banc'], ['long', 'lent'], ['son', 'sang']] },
		{ contrast: 'fr-eu-e', hardFor: 'en es it pl', pairs: [['deux', 'des'], ['ceux', 'ces'], ['feu', 'fée']] },
		{ contrast: 'fr-final-voice', hardFor: 'de pl', pairs: [['vide', 'vite'], ['cage', 'cache'], ['onze', 'once'], ['base', 'basse']] },
		{ contrast: 'fr-z-s', hardFor: 'es', pairs: [['poison', 'poisson'], ['désert', 'dessert'], ['cousin', 'coussin']] }
	],
	it: [
		{ contrast: 'it-double', hardFor: 'de en es fr pl', pairs: [['nonno', 'nono'], ['notte', 'note'], ['sette', 'sete'], ['palla', 'pala'], ['cappello', 'capello']] },
		{ contrast: 'it-gli', hardFor: 'de en fr pl', pairs: [['gli', 'li'], ['figli', 'fili'], ['tagli', 'tali']] },
		{ contrast: 'it-gn', hardFor: 'de en', pairs: [['campagna', 'campana'], ['sogno', 'sono'], ['regno', 'reno']] }
	],
	pl: [
		{ contrast: 'pl-ś-sz', hardFor: 'de en es fr it', pairs: [['wieś', 'wiesz'], ['Kasia', 'kasza'], ['prosię', 'proszę'], ['siał', 'szał']] },
		{ contrast: 'pl-ć-cz', hardFor: 'de en es fr it', pairs: [['grać', 'gracz'], ['biegać', 'biegacz'], ['słuchać', 'słuchacz'], ['bić', 'bicz']] },
		{ contrast: 'pl-ź-ż', hardFor: 'de en es fr it', pairs: [['buzia', 'burza'], ['duzi', 'duży'], ['ziarna', 'żarna']] },
		{ contrast: 'pl-y-i', hardFor: 'de en es fr it', pairs: [['być', 'bić'], ['był', 'bił'], ['myła', 'miła'], ['my', 'mi']] },
		{ contrast: 'pl-ł-l', hardFor: 'de en es fr it', pairs: [['łata', 'lata'], ['łaska', 'laska'], ['płac', 'plac'], ['byłe', 'byle']] },
		{ contrast: 'pl-ą-o', hardFor: 'de en es fr it', pairs: [['kąt', 'kot'], ['rąk', 'rok'], ['bąk', 'bok'], ['mąka', 'moka']] },
		{ contrast: 'pl-ń-n', hardFor: 'de en es it', pairs: [['pań', 'pan'], ['stań', 'stan'], ['czyń', 'czyn']] },
		{ contrast: 'pl-c-s', hardFor: 'es fr', pairs: [['noc', 'nos'], ['piec', 'pies'], ['koc', 'kos']] },
		{ contrast: 'pl-z-s', hardFor: 'es', pairs: [['koza', 'kosa'], ['złota', 'słota'], ['zwój', 'swój']] },
		{ contrast: 'pl-s-z', hardFor: 'de', pairs: [['kosa', 'koza'], ['sera', 'zera'], ['kosy', 'kozy']] }
	]
};

/** What it should be and what it was, for those who name the sounds. */
const MIXED_UP: Record<string, Record<string, string>> = {
	en: {
		...{ 'i ɪ': 'en-ee-i', 'æ ɛ': 'en-a-e', 'æ ʌ': 'en-a-u', 'θ t': 'en-th-t', 'θ s': 'en-th-s', 'w v': 'en-w-v' },
		...{ 'd t$': 'en-final-voice', 'ɡ k$': 'en-final-voice', 'z s$': 'en-final-voice', 'v f$': 'en-final-voice' }
	}
};
export const contrastOf = (language: string, expected: string, heard: string, isLast: boolean) => {
	const known = MIXED_UP[language];
	const both = `${expected.replace('g', 'ɡ')} ${heard}`;
	return known?.[both] ?? (isLast ? known?.[`${both}$`] : undefined);
};

/** The other words of its pairs, whichever of the two it is. */
export const rivalsInPairs = (language: string, word: string) =>
	(PAIRS[language] ?? []).flatMap(({ pairs }) =>
		pairs.flatMap(([one, other]) =>
			one.toLowerCase() === word ? [other] : other.toLowerCase() === word ? [one] : []
		)
	);

/** The word that this one becomes when these sounds are mixed up, and nothing else is off. */
export function twinOf(language: string, word: string, sounds: HeardSound[]) {
	const sure = sounds.filter((sound) => sound.sure);
	const own = (PAIRS[language] ?? []).filter(
		({ contrast }) => sure.length && sure.every((sound) => sound.contrast === contrast)
	);
	const same = (one: string) => one.toLowerCase() === word.normalize('NFC').toLowerCase();
	return own.flatMap(({ pairs }) => pairs).find(([right]) => same(right))?.[1];
}

export type SoundPair = { contrast: string; words: [string, string] };

/** Every pair worth saying for somebody with this first language. */
export const pairsFor = (language: string, native: string): SoundPair[] =>
	(PAIRS[language] ?? []).flatMap(({ contrast, hardFor, pairs }) =>
		hardFor.split(' ').includes(native) ? pairs.map((words) => ({ contrast, words })) : []
	);
