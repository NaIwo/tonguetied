// What words alone tell about a turn: whether there are any, whether somebody is likely to go on, and whether
// what was heard while the teacher spoke is meant to stop it. The ears are those of a stranger, so where
// nobody can tell, they are done: if they go on after all, the answer is taken back before anybody has heard it.
import { wordsIn } from '../../cut-off.ts';

/** Nobody ends a sentence with these: something has to follow. */
const OPEN: Record<string, string> = {
	en: `and but or because if the a an of with my your our their from i he she we they than very into i'm it's
		he's she's was were`,
	es: `y e o u pero porque que si el la los las un una unos unas de del a al en con para por sin mi tu su mis
		tus sus muy es era soy estoy cuando donde yo me te se sobre entre hasta desde nuestro nuestra`,
	de: `und oder aber weil dass wenn der die ein eine einen einem einer für von bei mein meine meinen meinem
		dein deine deinen ich wir sehr im am zum zur vom beim als ob den dem des sondern`,
	fr: `et ou mais parce que si le la les un une des de du à au aux en dans avec pour sans sur mon ma mes ton ta
		tes son sa ses très je c'est est j'ai quand comme chez notre votre qui`,
	it: `e ed o ma che se il lo la i gli le un uno una di del della dei delle a al alla in nel nella con per da dal
		dalla su sul mio mia è io quando ho sono anche tra fra`,
	pl: `i a ale albo lub że żeby jeśli w we z ze na do od o u po dla przez przed nad pod za przy bez mój moja
		moje twój twoja swój który która które ponieważ gdy czy oraz`
};
/** They are looking for the next word, in whatever language. */
const THINKING = `um uh uhm uhh erm hm hmm hmmm mm mmm eh ehm em äh ähm öh euh heu ehh eee yyy mmh`;
/** Breath that was written down. "Oh", "ah" and "aha" say something. */
const BREATH = `mhm mmhm mh hm uf uff ufff puh puuh pf pff pfff phew`;
/** Somebody is listening, and says so. */
const LISTENING: Record<string, string> = {
	en: `yeah yes right sure okay ok`,
	es: `sí claro vale ya ok`,
	de: `ja genau stimmt okay ok klar`,
	fr: `oui d'accord voilà ok`,
	it: `sì certo ok va bene ecco`,
	pl: `tak no jasne dobra okej ok`
};
const HUMMING = `mhm mm mmm mmhm hm hmm aha uh-huh ah oh o a`;

const has = (list: string, word: string) => ` ${list.replace(/\s+/g, ' ')} `.includes(` ${word} `);

/** How people laugh, by the sound it begins with: "haha", "ahahaha", "jajaja". */
const laughOf = (start: string) =>
	['aá', 'eéè', 'ií', 'oó'].map((vowel) => `[${vowel}]?(?:${start}+[${vowel}]+){2,}${start}*`);
const LAUGHS = [...laughOf('h'), '(?:a+h+){2,}a*', '(?:e+h+){2,}e*', '(?:i+h+){2,}i*'];
const MORE_LAUGHS: Record<string, string[]> = { es: laughOf('j'), pl: laughOf('ch') };
/** A bit of it. Many of these are words, too, so there have to be more of them: "ha, ha". */
const BITS = 'ha he hé hi ho ah eh ih';
const MORE_BITS: Record<string, string> = { es: 'ja já je ji jo', pl: 'cha che chi' };
/** Two of these are no laugh in those languages: "Ja, ja." "Hi, hi!" */
const PAIRS: Record<string, string> = { de: 'ja', en: 'hi he' };
/** Yes, yes in German, and eggs in Polish. */
const SAYS_JAJA = ['de', 'pl'];

const LETTER = '[\\p{L}\\p{N}]';
const first = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * What was said, without laughs and without sentences that are only breath or a search for words. Empty if
 * nothing else was said. Words stay, even those that sound like it: "aha", "ahí", "oh", and a German "jaja".
 */
export function withoutNoise(text: string, [learning = '', other = '']: string[]) {
	const bits = `${BITS} ${MORE_BITS[learning] ?? ''}`.trim();
	const laughs = [...LAUGHS, ...(MORE_LAUGHS[learning] ?? [])].join('|');
	const isLaugh = new RegExp(`^(?:${laughs})$`, 'u');
	const isPair = (bit: string) => ![learning, other].some((language) => has(PAIRS[language] ?? '', bit));
	const isNoise = (words: string[]) => {
		const own = words.filter((word) => has(bits, word));
		return (
			words.every((word) => isLaugh.test(word) || has(`${BREATH} ${THINKING}`, word) || own.includes(word)) &&
			(!own.length || (new Set(own).size === 1 && own.length > (isPair(own[0]!) ? 1 : 2)))
		);
	};
	const sentences = text.normalize('NFC').match(/[^.!?…]*[.!?…]*/g) ?? [];
	// "Eh?" is a question.
	const said = sentences.filter((sentence) => sentence.includes('?') || !isNoise(wordsIn(sentence))).join('');

	const run = `(?<bit>${bits.replaceAll(' ', '|')})(?:[\\s,!¡-]+\\k<bit>){2,}`;
	const laughing = new RegExp(`[\\s,;–—-]*[¡(]?(?<!${LETTER})(?:${laughs}|${run})(?!${LETTER})[!)]*`, 'giu');
	const isWord = (found: string) => SAYS_JAJA.includes(other) && wordsIn(found).join() === 'jaja';
	const rest = said
		.replace(laughing, (found) => (isWord(found) ? found : ''))
		.replace(/^[\s,;.!…–—-]+/, '')
		.replace(/\s+/g, ' ')
		.trim();
	if (!new RegExp(LETTER, 'u').test(rest)) return '';
	return rest === text.trim() ? rest : first(rest);
}

/** They were still looking for something to say, after a sentence that sounds finished. */
export function isThinking(text: string) {
	const last = wordsIn(text).at(-1) ?? '';
	return has(THINKING, last) && !has(BREATH, last);
}

/** Whether two texts are the same to the ear, as no recording is written down twice in the same way. */
export const soundsLike = (one: string, other: string) => wordsIn(one).join(' ') === wordsIn(other).join(' ');

/** Whether that may be all they want to say, in the language they are learning or in the other one. */
export function isFinished(text: string, [learning = '', other = '']: string[]) {
	const last = wordsIn(text).at(-1) ?? '';
	if (has(THINKING, last)) return false;
	if (/[?!]["”»)]*\s*$/.test(text)) return true;
	if (/(?:[,;:…–—-]|\.\.)\s*$/.test(text)) return false;
	if (has(OPEN[learning] ?? '', last)) return false;
	// What is the end of a sentence in one language is the middle of it in another.
	return /\.\s*$/.test(text) || !has(OPEN[other] ?? '', last);
}

/** Fewer words than this are as good as the end of the reply. */
const NEAR_THE_END = 4;
/** An echo is of what is being said right now, give or take. */
const [BEFORE, AFTER] = [7, 4];
/** So much of it has to be the same, as an echo is not understood well. */
const SAME = 0.75;

/**
 * What was heard while a reply was read out, unless it is a reason to stop: an "mhm" is `nothing`, and the
 * reply itself from the loudspeaker an `echo`. `heard` is the beginning of it, up to where it was stopped.
 */
export function noInterruption(text: string, reply: string, heard: string, languages: string[]) {
	const words = wordsIn(text);
	const rest = wordsIn(reply.slice(heard.length));
	const listens = [HUMMING, ...languages.map((language) => LISTENING[language] ?? '')].join(' ');
	// After the question it is an answer.
	if (rest.length >= NEAR_THE_END && words.length <= 3 && words.every((word) => has(listens, word))) return 'nothing';
	const around = [...wordsIn(heard).slice(-BEFORE), ...rest.slice(0, AFTER)];
	return inCommon(words, around) >= words.length * SAME ? 'echo' : null;
}

/** How many words are in both, in the same order. */
function inCommon(some: string[], others: string[]) {
	let row = others.map(() => 0);
	for (const one of some) {
		const before = row;
		row = [];
		for (const [at, other] of others.entries())
			row.push(one === other ? (before[at - 1] ?? 0) + 1 : Math.max(before[at] ?? 0, row[at - 1] ?? 0));
	}
	return row.at(-1) ?? 0;
}
