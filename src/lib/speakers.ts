// Who says what in a conversation, and on which side of it they are.
import type { Voice } from './listening.ts';

export type Side = 0 | 1;

/**
 * "Ana: Hola." What stands in front of the colon is short and begins with a capital, in alphabets that
 * have them. Behind the colon there is a space, or it is one of the wide ones: "10:30" is a time.
 */
const TURN =
	/^((?=[\p{Lu}\p{Lt}\p{Lo}])[\p{L}\p{M}\p{N}.'’\- ]{1,30}?(?: ?[(\uff08][^()\uff08\uff09]{1,30}[)\uff09])?)\s?(?::\s+|\uff1a\s*)(?=\S)/u;

/** "Ana (sonríe)" is still Ana. */
const who = (name: string) => name.replace(/ ?[(\uff08].*/, '').toLocaleLowerCase();

/** Two people take turns on two sides. Somebody new gets the other side than who has just spoken. */
export function sidesOf(names: string[]): Side[] {
	const sides = new Map<string, Side>();
	let last: Side = 1;
	return names.map((name) => {
		last = sides.get(who(name)) ?? (last ? 0 : 1);
		sides.set(who(name), last);
		return last;
	});
}

/** Where the name ends in the line, and where what they say begins. */
export type Turn = { side: Side; name: number; speech: number };

/**
 * Which of these lines are said by whom, or null. A list looks the same, "Tiempo: 20 minutos", but
 * nobody in it comes back. Who speaks only once counts next to somebody who does.
 */
export function turnsOf(lines: string[]): (Turn | null)[] {
	const found = lines.map((line) => TURN.exec(line));
	const names = found.map((match) => who(match?.[1] ?? ''));
	const isBack = names.map((name, index) => name !== '' && names.indexOf(name) !== names.lastIndexOf(name));
	const isTurn = names.map(
		(name, index) => name !== '' && Boolean(isBack[index] || isBack[index - 1] || isBack[index + 1])
	);
	const speakers = names.filter((_, index) => isTurn[index]);
	if (new Set(speakers).size < 2) return lines.map(() => null);
	const sides = sidesOf(speakers);
	return found.map((match, index) =>
		match?.[1] && isTurn[index]
			? { side: sides.shift() ?? 0, name: match[1].length, speech: match[0].length }
			: null
	);
}

const QUOTED = /«[^«»]+»|»[^«»]+«|„[^„“”"]+[“”"]|“[^“”]+”|"[^"]+"|「[^「」]+」/gu;
/** A dash that opens or closes what is said, and not one inside of a word or a number. */
const DASH = /(?<=^|\s)[—–]|[—–](?=[\s.,;:!?…]|$)/gu;

/** Speech, and not a title or a word that is only mentioned. */
const isSpeech = (inside: string, before: string, after: string) =>
	/[.!?…,]$/.test(inside) || /:\s*$/.test(before) || (/(?:^|[.!?…]\s+)$/.test(before) && /^,?\s+\p{Ll}/u.test(after));

/** Where somebody speaks inside of a paragraph that is told: in quotation marks, or behind a dash. */
export function saidIn(paragraph: string): [from: number, to: number][] {
	const said: [number, number][] = [];
	let start = 0;
	for (const line of paragraph.split('\n')) {
		const begins = /^[—–]/.test(line);
		let from = -1;
		for (const { index } of line.matchAll(DASH)) {
			if (from >= 0) {
				said.push([start + from, start + index]);
				from = -1;
			} else if (begins || /[.!?…:]\s+$/.test(line.slice(0, index))) from = index;
		}
		if (from >= 0) said.push([start + from, start + line.length]);
		start += line.length + 1;
	}
	if (said.length) return said;
	return [...paragraph.matchAll(QUOTED)].flatMap(({ 0: quote, index }): [number, number][] => {
		const end = index + quote.length;
		const isSaid = isSpeech(quote.slice(1, -1).trim(), paragraph.slice(0, index), paragraph.slice(end));
		return isSaid ? [[index, end]] : [];
	});
}

/** Names and words that do not end the way most of them do. */
const WOMEN = new Set(
	'carmen isabel raquel pilar inés inès beatriz mercedes dolores rocío consuelo soledad miriam ruth ester esther judith sarah hannah deborah elisabeth elizabeth margaret kate jane grace claire marie sophie julie charlotte louise jeanne élise hélène anne alice irene beatrice chloé zoé manon marion alison susan helen carol lily lucy emily mary amy molly holly katie nancy betty rose joyce ingrid karin katrin kathrin birgit astrid gudrun doris agnes ines iris madame mme mademoiselle mlle mrs ms miss frau mother mum mom mère mutter mamá maman nurse waitress madre moglie mujer schwester tochter sœur sister daughter aunt'.split(' ')
);
const MEN = new Set(
	'luca andrea nicola mattia elia borja joshua ezra papa papá uwe arne malte ole pierre philippe antoine guillaume jérôme alexandre étienne baptiste maxime george mike dave steve luke jake pete joe père monsieur homme'.split(' ')
);

/** Going by how names and professions end where the voices speak. Null for "A" and for "2". */
function isWoman(name: string, language: string) {
	const words = who(name).split(/[^\p{L}\p{M}'’]+/u).filter((word) => word.length > 1);
	const [first] = words;
	if (!first) return null;
	if (words.some((word) => WOMEN.has(word))) return true;
	// "Andrea" is a man in Italy alone.
	if (MEN.has(first) && !(first === 'andrea' && language !== 'it')) return false;
	if (first.endsWith('a')) return true;
	if (language === 'de') return /(?:e|in)$/.test(first) && !/(?:tin|vin|win|jamin)$/.test(first);
	return language === 'fr' && /e$/.test(first);
}

/** The voice they know from everywhere else comes last. */
const TELLERS: Voice[] = ['other-woman', 'other-man', 'man', 'woman'];

/**
 * Who is read by which voice, if these people talk in a text. Everybody else, such as whoever tells
 * the story, is `null` and has a voice that nobody in it has, as long as there is one.
 */
export function castOf(names: string[], language: string): (name: string | null) => Voice {
	const cast = new Map<string, Voice>();
	const isFree = (voice: Voice) => ![...cast.values()].includes(voice);
	let last = false;
	for (const name of names) {
		if (cast.has(who(name))) continue;
		last = isWoman(name, language) ?? !last;
		const own: Voice[] = last ? ['woman', 'other-woman'] : ['man', 'other-man'];
		cast.set(who(name), own.find(isFree) ?? own[0] ?? 'woman');
	}
	const teller = cast.size ? TELLERS.find(isFree) : 'woman';
	return (name) => (name !== null && cast.get(who(name))) || teller || 'woman';
}
