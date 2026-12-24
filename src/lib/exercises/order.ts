// Knows where the words of a sentence can stand in a language in which the endings, and not the order,
// say who does what. Nobody lists every order that is right, so an answer with the right words in one
// that people could use counts, and is shown the usual one. In doubt it says no, as before.
import { numberOf } from './numbers.ts';

type Order = {
	/** Belong to the word after them. */
	before: RegExp;
	/** Belong between the words around them. */
	joins: RegExp;
	/** Come first, alone or after a word that belongs to them. */
	first: RegExp;
	/** Too short to come first, or to be far from the words they were with. */
	short: RegExp;
	/** Two words that always stand like this. */
	phrases: RegExp;
	/** What may describe the word after it. They stay side by side, whichever comes first. */
	describes: (word: string, next: string) => boolean;
};

const oneOf = (words: string) => new RegExp(`^(?:${words.trim().split(/\s+/).join('|')})$`);

const DESCRIBING_PL = oneOf('mój twój swój nasz wasz ten tamten jego jej ich');
/** They end like a noun that "nowa" describes. */
const VERBS_PL = oneOf(`
	ma mieszka czyta kocha gra zna szuka czeka słucha ogląda pyta rozmawia używa zamyka otwiera zaczyna
	wraca śpiewa biega pływa sprząta trwa pomaga wygląda odpoczywa
`);
/** Endings of an adjective, and what the noun after it then ends in. */
const AGREE_PL: [RegExp, RegExp][] = [
	[/(?:ego|emu|ej|[yi]ch|[yi]m|[yi]mi)$/, /./],
	[/ą$/, /[ąę]$/],
	[/a$/, /a$/],
	[/e$/, /[aeiouyę]$/],
	[/(?<!l|ł)[yi]$/, /[^aąęou]$/]
];

const ORDERS: Record<string, Order> = {
	pl: {
		before: oneOf(`
			nie w we z ze do od ode na po za o u przy przed nad pod bez dla przez między oprócz podczas
			według wobec zamiast około tylko też także również nawet prawie zbyt dość całkiem
		`),
		joins: oneOf('i oraz lub albo ani niż jako'),
		first: oneOf(`
			czy kto kogo komu kim co czego czemu czym gdzie kiedy jak jaki jaka jakie jaką jakiego jakiej
			jakim jakich który która które którą którego której którym których ile ilu skąd dokąd dlaczego
			że żeby aby bo ale więc a gdy gdyby jeśli jeżeli ponieważ choć chociaż dopóki zanim
		`),
		short: oneOf('się mi ci mu go cię to'),
		phrases: oneOf('dzień.dobry dobry.wieczór wszystkiego.najlepszego przede.wszystkim proszę.bardzo'),
		describes: (word, next) =>
			DESCRIBING_PL.test(word) ||
			numberOf(word, 'pl') !== undefined ||
			(!VERBS_PL.test(next) && AGREE_PL.some(([ending, noun]) => ending.test(word) && noun.test(next)))
	}
};

/**
 * Whether the words of a right sentence can stand in another order too. Both have the same words, as
 * keys; `text` is the right sentence as it is written.
 */
export function canStand(order: string[], right: string[], text: string, language: string) {
	const rules = ORDERS[language];
	// What belongs to one part of a longer sentence means something else in the other.
	if (!rules || right.length < 3 || /[\p{L}\p{N}"”)]\s*[,;:.!?…–—]+\s*[\p{L}\p{N}"„(]/u.test(text)) return false;
	const follows = (one: string | undefined, next: string | undefined) =>
		order.some((word, at) => word === one && order[at + 1] === next);
	return right.every((word, at) => {
		const [last, next] = [right[at - 1], right[at + 1]];
		if (rules.first.test(word)) {
			const start = right.slice(0, at + 1);
			const isFirst = start.slice(0, -1).every((one) => rules.before.test(one));
			return isFirst && start.every((one, place) => order[place] === one);
		}
		if (rules.joins.test(word)) return follows(last, word) && follows(word, next);
		if (rules.before.test(word)) return follows(word, next);
		if (rules.phrases.test(`${word} ${next}`)) return follows(word, next);
		if (rules.short.test(word)) {
			// "Jak się masz?", and never "Jak masz się?".
			if (last && rules.first.test(last)) return follows(last, word);
			const isNear = [last, next].some((one) => one && (follows(one, word) || follows(word, one)));
			return isNear && (at === 0 || order[0] !== word);
		}
		const isDescribed = next !== undefined && !rules.before.test(next) && rules.describes(word, next);
		return !isDescribed || follows(word, next) || follows(next, word);
	});
}
