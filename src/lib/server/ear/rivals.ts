// What a learner may have said instead of a word, written as a word: "cli" for "gli", "note" for "notte".
// Asked only whether "gli" was said, a judge finds "cli" good enough. Asked for both, it hears which.
import type { HeardWord, Judgement } from '../../pronunciation.ts';
import { inDoubt, weigh } from './azure.ts';
import { rivalsInPairs } from './pairs.ts';

/** Letters of a word, and what stands there in what was said instead. */
type Change = { from: string; to: string };
/** What somebody has said wrong before, and in how many words. */
export type Habits = (Change & { times: number })[];
export type MixUps = {
	habits: Habits;
	/** What this word may turn into, the most likely first. Undefined if nobody knows it yet. */
	said: (word: string) => string[] | undefined;
};
export const NO_MIX_UPS: MixUps = { habits: [], said: () => undefined };

const lower = (text: string) => text.normalize('NFC').toLowerCase();

/** Any letter twice, and once. Whoever says "note" for "notte" also says "nono" for "nonno". */
const [TWICE, ONCE] = ['··', '·'];

/** "gl" for "l" when somebody has said "li" for "gli". */
export function habitOf(word: string, other: string): Change {
	const [one, two] = [lower(word), lower(other)];
	const shorter = Math.min(one.length, two.length);
	let start = 0;
	while (start < shorter && one[start] === two[start]) start++;
	let after = 0;
	while (after < shorter - start && one.at(-1 - after) === two.at(-1 - after)) after++;
	const [from, to] = [one.slice(start, one.length - after), two.slice(start, two.length - after)];
	const before = one[start - 1];
	if (from && to) return { from, to };
	if (before && from === before) return { from: TWICE, to: ONCE };
	if (before && to === before) return { from: ONCE, to: TWICE };
	// With a letter next to it, as nothing cannot be found in a word.
	const next = after ? (one[one.length - after] ?? '') : '';
	return next ? { from: from + next, to: to + next } : { from: before + from, to: before + to };
}

const withHabit = (word: string, { from, to }: Change) =>
	from === TWICE ? word.replace(/(\p{L})\1/u, '$1') : word.replace(from, to);

/** All that a word may turn into: first what this person does, then what is the most likely. */
function mixUpsOf(language: string, word: string, { habits, said }: MixUps) {
	const low = lower(word);
	const known = said(word);
	const all = [...rivalsInPairs(language, low), ...(known ?? habits.map((habit) => withHabit(low, habit)))]
		.map(lower)
		.filter((one, index, all) => one && one !== low && all.indexOf(one) === index);
	const timesOf = (other: string) => {
		const { from, to } = habitOf(low, other);
		return habits.find((habit) => habit.from === from && habit.to === to)?.times ?? 0;
	};
	const first = word.slice(0, 1);
	const isTitle = first !== first.toLowerCase();
	return all
		.toSorted((one, other) => timesOf(other) - timesOf(one))
		.map((one) => (isTitle ? one.slice(0, 1).toUpperCase() + one.slice(1) : one));
}

export type Rival = {
	/** The place of the word in what was heard. */
	index: number;
	/** What may have been said instead of it. */
	word: string;
	/** All of the text, with that in it. */
	text: string;
};

/** Each of them costs as much as the recording itself. */
const MOST = 2;
/** In a long text a word is so short that asking again says little. */
export const WORDS_MAX = 6;

/** What is worth asking about: the words in the order in which they were in doubt, one mix-up for each at a time. */
export function rivalsOf(language: string, text: string, words: HeardWord[], mixUps: MixUps): Rival[] {
	if (words.length > WORDS_MAX) return [];
	return inDoubt(words)
		.flatMap((index) => {
			const { word, start, end } = words[index] as HeardWord;
			return mixUpsOf(language, word, mixUps).map((other, turn) => ({
				rival: { index, word: other, text: text.slice(0, start) + other + text.slice(end) },
				turn
			}));
		})
		.toSorted((a, b) => a.turn - b.turn)
		.map(({ rival }) => rival);
}

/**
 * Whether it was rather one of the words that it is mixed up with. `listen` has the same recording held
 * against another text, or gives null when what is known has to do.
 */
export async function askAgain(
	words: HeardWord[],
	rivals: Rival[],
	listen: (text: string) => Promise<Judgement | null>
) {
	let left = MOST;
	for (const { index, word, text } of rivals) {
		if (!left) break;
		// What was found out about it stands.
		if (words[index]?.verdict === 'off') continue;
		const other = await listen(text);
		if (!other) break;
		left--;
		words = weigh(words, index, word, other);
	}
	return words;
}
