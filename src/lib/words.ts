// Vocabulary as the pages see it: what a word is like, and how a list of them is searched,
// filtered and grouped.
export const WORD_KINDS = ['noun', 'verb', 'adjective', 'adverb', 'phrase', 'other'] as const;
export type WordKind = (typeof WORD_KINDS)[number];

/** What a card asks for: the meaning of the word, or the word itself. */
export const DIRECTIONS = ['recognise', 'produce'] as const;
export type Direction = (typeof DIRECTIONS)[number];

export const CARD_STATES = ['new', 'learning', 'review', 'relearning'] as const;
export type CardState = (typeof CARD_STATES)[number];

export const LINKS = ['family', 'similar', 'opposite', 'confusable'] as const;
export type LinkKind = (typeof LINKS)[number];
export const LINK_NAMES: Record<LinkKind, string> = {
	family: 'Same family',
	similar: 'Similar meaning',
	opposite: 'Opposite',
	confusable: 'Easy to mix up'
};

export type Rating = 1 | 2 | 3 | 4;
export const RATINGS = [
	{ rating: 1, name: 'Again' },
	{ rating: 2, name: 'Hard' },
	{ rating: 3, name: 'Good' },
	{ rating: 4, name: 'Easy' }
] as const;
export const isRating = (value: number): value is Rating => [1, 2, 3, 4].includes(value);

/** saved: no flashcards. new: never asked. known: remembered for three weeks or more, as in Anki. */
export const LEVELS_OF_WORDS = ['saved', 'new', 'learning', 'familiar', 'known'] as const;
export type WordLevel = (typeof LEVELS_OF_WORDS)[number];
export const LEVEL_NAMES: Record<WordLevel, string> = {
	saved: 'No flashcards',
	new: 'New',
	learning: 'Learning',
	familiar: 'Familiar',
	known: 'Known'
};
const FAMILIAR_AFTER = 7;
const KNOWN_AFTER = 21;

export type ListedCard = {
	direction: Direction;
	state: CardState;
	interval: number;
	lapses: number;
	suspended: boolean;
};

/** How well a word is known, going by the card that is remembered worst. */
export function levelOf(known: boolean, cards: ListedCard[]): WordLevel {
	if (known) return 'known';
	if (!cards.length) return 'saved';
	const asked = cards.filter(({ state }) => state !== 'new');
	if (!asked.length) return 'new';
	const isOpen = ({ state, suspended }: ListedCard) => state === 'new' && !suspended;
	if (cards.some(isOpen) || asked.some(({ state }) => state !== 'review')) return 'learning';
	const days = Math.min(...asked.map(({ interval }) => interval));
	return days >= KNOWN_AFTER ? 'known' : days >= FAMILIAR_AFTER ? 'familiar' : 'learning';
}

export type ListedWord = {
	id: string;
	term: string;
	/** Without the article; what the word is sorted by. */
	key: string;
	meaning: string;
	kind: WordKind;
	topic: string;
	level: WordLevel;
	/** Forgotten several times after it had been learned. */
	hard: boolean;
	suspended: boolean;
	draft: boolean;
	ankiDeck: string | null;
	createdAt: Date;
	due: Date | null;
};

export const HARD_AFTER = 4;

export const GROUPINGS = {
	topic: 'Topic',
	level: 'How well I know it',
	kind: 'Part of speech',
	added: 'Date added',
	letter: 'First letter'
} as const;
export type Grouping = keyof typeof GROUPINGS;

export const KIND_NAMES: Record<WordKind, string> = {
	noun: 'Nouns',
	verb: 'Verbs',
	adjective: 'Adjectives',
	adverb: 'Adverbs',
	phrase: 'Phrases',
	other: 'Other'
};

export const FILTERS = {
	hard: 'Hard to remember',
	due: 'Due today',
	suspended: 'Paused',
	anki: 'In Anki',
	'not-anki': 'Not in Anki'
} as const;

export type WordQuery = {
	search: string;
	/** A level or one of FILTERS. Empty for everything. */
	show: string;
	topic: string | null;
	/** A deck in Anki. */
	deck: string | null;
	group: Grouping;
	/** How many words to show at most. */
	limit: number;
};

/** The rest is found by searching or filtering, or with "Show more". */
export const PAGE_SIZE = 200;

export function readQuery(params: URLSearchParams): WordQuery {
	const group = params.get('group') ?? '';
	return {
		search: (params.get('q') ?? '').slice(0, 100),
		show: params.get('show') ?? '',
		topic: params.get('topic') || null,
		deck: params.get('deck') || null,
		group: Object.hasOwn(GROUPINGS, group) ? (group as Grouping) : 'topic',
		limit: Math.max(1, Math.min(100, Math.floor(Number(params.get('pages')) || 1))) * PAGE_SIZE
	};
}

/** Finds "mañana" when somebody types "manana". */
export const searchable = (text: string) =>
	text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ł/g, 'l');

function matches(word: ListedWord, { search, show, topic, deck }: WordQuery, dayEnds: Date) {
	if (topic !== null && word.topic !== topic) return false;
	if (deck !== null && word.ankiDeck !== deck) return false;
	const text = searchable(search).trim();
	if (text && !searchable(`${word.term}\n${word.meaning}`).includes(text)) return false;
	if (show === 'hard') return word.hard;
	if (show === 'due') return Boolean(word.due && word.due < dayEnds);
	if (show === 'suspended') return word.suspended;
	if (show === 'anki') return word.ankiDeck !== null;
	if (show === 'not-anki') return word.ankiDeck === null;
	return !show || word.level === show;
}

const MONTH = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** The name of the group a word is in, and what its groups are sorted by. */
function groupOf(word: ListedWord, group: Grouping): [name: string, order: string] {
	switch (group) {
		case 'topic':
			return word.topic ? [word.topic, `0${word.topic}`] : ['No topic', '1'];
		case 'level':
			return [LEVEL_NAMES[word.level], String(LEVELS_OF_WORDS.indexOf(word.level))];
		case 'kind':
			return [KIND_NAMES[word.kind], String(WORD_KINDS.indexOf(word.kind))];
		case 'added': {
			const months = word.createdAt.getUTCFullYear() * 12 + word.createdAt.getUTCMonth();
			return [MONTH.format(word.createdAt), String(1_000_000 - months)];
		}
		case 'letter': {
			const letter = ([...word.key][0] ?? '#').toLocaleUpperCase();
			return [letter, letter];
		}
	}
}

export type WordGroup = { name: string; words: ListedWord[]; total: number };

export function browse(words: ListedWord[], query: WordQuery, dayEnds: Date, language: string) {
	const { compare } = new Intl.Collator(language);
	const found = words.filter((word) => matches(word, query, dayEnds));
	const groups = new Map<string, WordGroup & { order: string }>();
	for (const word of found) {
		const [name, order] = groupOf(word, query.group);
		const group = groups.get(name);
		if (group) group.words.push(word);
		else groups.set(name, { name, order, words: [word], total: 0 });
	}
	let left = query.limit;
	const shown: WordGroup[] = [];
	for (const { name, words } of [...groups.values()].sort((a, b) => compare(a.order, b.order))) {
		if (left <= 0) break;
		words.sort((a, b) =>
			query.group === 'added'
				? b.createdAt.getTime() - a.createdAt.getTime()
				: compare(a.key, b.key)
		);
		shown.push({ name, words: words.slice(0, left), total: words.length });
		left -= words.length;
	}
	return { groups: shown, total: found.length };
}

export function countLevels(words: ListedWord[]) {
	const counts: Record<WordLevel, number> = { saved: 0, new: 0, learning: 0, familiar: 0, known: 0 };
	for (const { level } of words) counts[level]++;
	return counts;
}

/** "10m", "3d", "2.1mo", as on the buttons in Anki. */
export function formatInterval(milliseconds: number) {
	const minutes = milliseconds / 60_000;
	if (minutes < 1) return '<1m';
	if (minutes < 60) return `${Math.round(minutes)}m`;
	const hours = minutes / 60;
	if (hours < 24) return `${Math.round(hours)}h`;
	const days = hours / 24;
	if (days < 30) return `${Math.round(days)}d`;
	const rounded = (value: number) => String(Math.round(value * 10) / 10);
	return days < 365 ? `${rounded(days / 30)}mo` : `${rounded(days / 365)}y`;
}

export const TERM_MAX = 200;
export const TEXT_MAX = 500;
export const TOPIC_MAX = 60;
/** How many words can be asked for at once. */
export const BATCH_MAX = 50;
export const TOPIC_REQUEST_MAX = 200;
