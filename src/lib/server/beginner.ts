// What somebody can know at the beginning of a language, and what may be written for them. At A1 a level
// says too little: between hello and the past tense there are thirty topics. `knownSoFar` in path.ts
// finds out which of them are behind somebody.
import { FIRST_WORDS } from '../path/words.ts';
import { chaptersOf, unitsOf, type Unit } from '../path.ts';
import { formsOf, type GuideRule, type Phrase } from '../learn.ts';
import type { Learner } from './learner.ts';

export type Known = {
	/** The topics behind them and the one they are on, in the order of the path. */
	units: Unit[];
	/** In the first two chapters there is hardly anything but phrases to build on. */
	isNew: boolean;
	/** It is just what guided lessons have shown them, word by word, and not only what is usual. */
	isShown: boolean;
	/** How far they have come to where a text can be as long as A1 allows, from 0 to 1. */
	grown: number;
	/** All of it, for a prompt. */
	text: string;
	/** What they were shown, topic by topic, where that is known. */
	shown: Shown[];
};

type Said = Pick<Phrase, 'text'> & Partial<Phrase>;
/** What they have seen of a topic in the app itself, in place of what is usual there. See learn/taught.ts. */
export type Shown = { unit: string; phrases: Said[]; rule?: GuideRule | null; lines?: Said[] };

/** After so many chapters there is enough to say to fill a page. */
const GROWN_AFTER = chaptersOf('A1').slice(0, 3).flatMap(({ units }) => units).length;
const FIRST = new Set(
	chaptersOf('A1').slice(0, 2).flatMap(({ units }) => units).map(({ id }) => id)
);

const usualIn = ({ id }: Unit, language: string) => FIRST_WORDS[id]?.[language];
/** What else there was to see in a guided lesson: the forms of its rule, and its talk. */
const besides = ({ rule, lines = [] }: Shown) => [...(rule ? formsOf(rule) : []), ...lines.map(({ text }) => text)];
const everythingIn = (one: Shown) => [...one.phrases.map(({ text }) => text), ...besides(one)];
/** What can be asked again of what they were shown, with what it means. */
export const saidIn = (shown: Shown[]) => ({
	phrases: shown.flatMap(({ phrases }) => phrases).flatMap(({ text, means = '', when = '', can }) => (means ? { text, means, when, ...(can !== undefined && { can }) } : [])),
	lines: shown.flatMap(({ lines = [], rule }) => [...lines, ...(rule?.examples ?? [])]).flatMap(({ text, means = '' }) => (means ? { text, means } : []))
});
/** While there are only phrases to build on, what was shown takes the place of what is usual. */
const shownIn = ({ id }: Unit, shown: Shown[]) => shown.find((one) => one.unit === id && one.phrases.length);

/** `behind`: the topics before `unit`, which is the one they are on or read about. */
export function describeKnown(behind: Unit[], unit: Unit | null, language: string, shown: Shown[] = []): Known {
	const all = [...behind.filter((one) => one !== unit), ...(unit ? [unit] : [])];
	const order = unitsOf('A1');
	const units = all.toSorted((a, b) => order.indexOf(a) - order.indexOf(b));
	const isNew = behind.every(({ id }) => FIRST.has(id)) && (!unit || FIRST.has(unit.id));
	const known = { units, isNew, shown };
	const lines = units.flatMap((one) => {
		const { title, words, grammar, reviews } = one;
		// Nothing in it is new.
		if (reviews) return [];
		const seen = shownIn(one, shown);
		if (isNew && seen) {
			const phrases = seen.phrases.map(({ text, means }) => (means ? `${text} (${means})` : text));
			const more = [...new Set(besides(seen))].filter((text) => !seen.phrases.some((one) => one.text === text));
			return `- ${title}, just what they were shown: ${phrases.join(' ')}${more.length ? ` And with it: ${more.join(' ')}` : ''}`;
		}
		const said = [usualIn(one, language) ?? `ordinary words for ${words}`, grammar?.[language]].filter(Boolean);
		const first = seen ? `. They were shown these phrases, so use them first: ${seen.phrases.map(({ text }) => text).join(' ')}` : '';
		return `- ${title}: ${said.join('. Grammar: ')}${first}`;
	});
	const unseen = units
		.filter((one) => isNew && shownIn(one, shown))
		.flatMap((one) => usualIn(one, language)?.split('; ') ?? [])
		.filter((text) => newIn(text, known, language, { isExact: true }).length);
	return {
		...known,
		isShown: isNew && Boolean(unit ? shownIn(unit, shown) : units.some((one) => shownIn(one, shown))),
		grown: Math.min(1, behind.length / GROWN_AFTER),
		text: [
			`[What they know. This is all they have had, topic by topic]\n${lines.join('\n')}`,
			unseen.length && `[What they have not seen yet, though it belongs to these topics]\n${unseen.join('; ')}`
		]
			.filter(Boolean)
			.join('\n\n')
	};
}

/** How to stay within that, for whoever writes. `news`: how many words may be new, or none. */
export function knownRules({ isNew }: Pick<Known, 'isNew'>, { learning, native }: Pick<Learner, 'learning' | 'native'>, news: number) {
	const [L, N] = [learning.name, native.name];
	const newWords = news
		? `- At most ${news} words in all are new, and never two in one sentence: plain, useful ones that this really needs, first of all from [What they have not seen yet], if that is there. What is going on shows what they mean. With fewer it is better.`
		: `- Nothing is new, not a single word. What stands under [What they have not seen yet] stays out, however ordinary it is, and so does another form of a word they know: whoever has seen "come sta" does not know "come stai".`;
	return `${
		isNew
			? `- They know what stands under [What they know] and not one word more. So all of the ${L} is made of these very phrases and words, in the forms that stand there, of names, and of words that somebody who speaks ${N} knows at sight, such as "hotel". Another name, town or thing can take the place of the one in a phrase.
${newWords}`
			: `- They know what stands under [What they know]: these phrases, and the most ordinary words of these topics. At most ${news} words in all are new, never two in one sentence, and what is going on shows what they mean.`
	}
- No tense, case, pronoun or way to build a sentence that is not there, not even a small one. What cannot be said with that is not said.`;
}

/** Simple is no excuse for what nobody says. */
export const naturalRules = (language: string) =>
	`- Natural before simple. For every sentence think first of what a native speaker of ${language} would really say or write at this moment, and then take the simplest way in which it is still said like that. Never a sentence that is only there because its words are easy: no things in a row that do not belong together ("He has a small backpack and an address"), no verb that does not go with its object, no thought cut in half to make it short, no answer to something nobody has asked. A thought that cannot be said both simply and naturally is left out.`;

/** Where people say to each other what the first topics are about. Left to Claude, it is always the same party. */
const MOMENTS = [
	'two neighbours on the stairs, of whom one has just moved in',
	'two colleagues in the morning, one of them on the first day',
	'two guests at a dinner of a friend of both',
	'a guest from abroad and whoever is at the desk of a small hotel',
	'a call between two who do not know each other, on a bad line',
	'two parents who wait in front of a school',
	'two who sit next to each other in a course, before it begins',
	'two on a train who share a table',
	'a new flatmate at the door and the one who opens',
	'two friends who run into each other in the street',
	'somebody who is waiting for a person they have never seen, and the wrong person',
	'a patient or a visitor and the one at the reception of a doctor'
];
/** For when they have not said what it should be about. */
export const pickMoment = () =>
	`${MOMENTS[Math.floor(Math.random() * MOMENTS.length)]!}, unless people would not talk about the topic there; then another everyday moment of two people today`;

/** What makes a few phrases into something that two people would say to each other. */
export const FIRST_SCENE = `- It is one small whole, and something small comes of it, as much as their words can carry. With hello, thank you and sorry that is little, and little is enough: somebody is let through a door, has taken the wrong seat, has the wrong person on the phone, or two run into each other and part until tomorrow. With more words two find out that they are from the same town, or that she is the doctor he is here to see. One notices from what they say who they are to each other. No drama, and no joke that needs explaining.
- Every line is a whole thing that people say. Nobody throws in a single word, a town or a thing, because the words around it are missing: "Bologna? You, Bologna?" is nothing anybody says.
- Each line answers the one before it and takes up what it says. Nobody asks the same thing twice, nobody asks back before they have answered, and not every line ends with "And you?".
- If somebody does not understand, it is a name, a place or a number that they did not catch, because it comes from abroad or the line is bad, and the other one says it again. Everybody understands a hello and a "How are you?", so nobody ever asks to hear those again. Where there is nothing like that, nobody says that they do not understand: not every phrase of the topic has to come up, and a natural talk without one of them is better than an odd one with all.
- Nobody says sorry, thank you or that they do not understand unless one sees in the lines or in the scene what for: somebody has bumped into them, held the door, spoken too quietly.
- A greeting is one that such people give each other there: nobody asks a stranger in a shop how they are. Greetings come only at the beginning and a goodbye only at the very end.
- Only the two of them are there. They can talk about somebody else, but nobody speaks to a third person.
- People speak to each other as they would: friends and family informally, strangers formally, from the first line to the last. Nobody in it has the name of the learner, unless it is they themselves.`;

const IS_CAPITAL = /^\p{Lu}/u;
/** Behind this a capital says nothing. */
const IS_START = /(^|[\n.!?…:]\s*["“”«»„')\]–—-]*|[¿¡"“«„]|[–—]\s*)$/u;
const plain = (word: string) => word.normalize('NFC').toLocaleLowerCase();
const partsOf = (text: string) => text.match(/[\p{L}\p{M}]+/gu) ?? [];

/** Whether two words are forms of the same one, as far as the letters tell. */
function isAlike(one: string, other: string) {
	const shorter = Math.min(one.length, other.length);
	if (shorter < 4 || Math.abs(one.length - other.length) > 3) return one === other;
	let same = 0;
	while (same < shorter && one[same] === other[same]) same++;
	return same >= Math.max(3, shorter - 2);
}

/** "Ah", "oh", "mhm": they mean the same everywhere. */
const SOUND = /^(a+h+a*|o+h+|e+h+|m{2,}|m*h+m+)$/u;

type Closely = {
	/** Another form of what they know is new too. For what they are asked themselves. */
	isExact?: boolean;
	/** What it means, as it stands next to it. A name or an "hotel" is the same there. */
	meaning?: string;
};
/** The words of a text that no topic so far has had, each once. Names in the middle of a sentence do not count. */
export function newIn(
	text: string,
	{ units, shown, isNew }: Pick<Known, 'units' | 'shown' | 'isNew'>,
	language: string,
	{ isExact = false, meaning = '' }: Closely = {}
) {
	const had = new Set([
		...partsOf(meaning).map(plain),
		...shown.flatMap((one) => everythingIn(one).flatMap((text) => partsOf(text).map(plain))),
		...units
			.filter((unit) => !isNew || !shownIn(unit, shown))
			.flatMap((unit) => partsOf(`${usualIn(unit, language) ?? ''} ${unit.grammar?.[language] ?? ''}`).map(plain))
	]);
	const speakers = new Set(
		[...text.matchAll(/^([^\n:]{1,40}):/gm)].flatMap(([, name = '']) => partsOf(name).map(plain))
	);
	const found = [...text.matchAll(/[\p{L}\p{M}]+/gu)].map(({ 0: word, index }) => ({
		word: plain(word),
		// In German every noun has one.
		isName: language !== 'de' && IS_CAPITAL.test(word) && !IS_START.test(text.slice(Math.max(0, index - 8), index))
	}));
	const names = new Set([...speakers, ...found.filter(({ isName }) => isName).map(({ word }) => word)]);
	const isHad = (word: string) => had.has(word) || (!isExact && [...had].some((one) => isAlike(one, word)));
	return [...new Set(found.flatMap(({ word }) => (names.has(word) || SOUND.test(word) || isHad(word) ? [] : [word])))];
}

/** Where each of them stands in the text for the first time. */
export function placesOfNew(text: string, known: Known, language: string) {
	const words = new Set(newIn(text, known, language));
	return [...text.matchAll(/[\p{L}\p{M}]+/gu)].flatMap(({ 0: word, index }) =>
		words.delete(plain(word)) ? [{ start: index, text: word }] : []
	);
}
