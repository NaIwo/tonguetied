import { describe, expect, it } from 'vitest';
import {
	browse,
	countLevels,
	formatInterval,
	levelOf,
	PAGE_SIZE,
	readQuery,
	type ListedCard,
	type ListedWord
} from './words.ts';

const card = (changes: Partial<ListedCard> = {}): ListedCard => ({
	direction: 'recognise',
	state: 'review',
	interval: 30,
	lapses: 0,
	suspended: false,
	...changes
});

const word = (term: string, changes: Partial<ListedWord> = {}): ListedWord => ({
	id: term,
	term,
	key: term.replace(/^(el|la) /, ''),
	meaning: '',
	kind: 'noun',
	topic: '',
	level: 'saved',
	hard: false,
	suspended: false,
	draft: false,
	ankiDeck: null,
	createdAt: new Date('2026-05-01'),
	due: null,
	...changes
});

it('goes by the card that is remembered worst', () => {
	expect(levelOf(false, [])).toBe('saved');
	expect(levelOf(true, [])).toBe('known');
	expect(levelOf(false, [card({ state: 'new' })])).toBe('saved');
	expect(levelOf(false, [card(), card({ state: 'new' })])).toBe('learning');
	expect(levelOf(false, [card(), card({ state: 'new', suspended: true })])).toBe('known');
	expect(levelOf(false, [card(), card({ interval: 8 })])).toBe('familiar');
	expect(levelOf(false, [card(), card({ interval: 3 })])).toBe('learning');
	expect(levelOf(false, [card(), card({ state: 'relearning', interval: 0 })])).toBe('learning');
});

describe('browsing', () => {
	const words = [
		word('la mañana', { meaning: 'poranek', topic: 'Czas', level: 'known' }),
		word('el árbol', { meaning: 'drzewo', topic: 'Przyroda', hard: true }),
		word('zurdo', { meaning: 'leworęczny', kind: 'adjective', ankiDeck: 'Spanish' }),
		word('la zeta', { due: new Date('2026-05-02'), createdAt: new Date('2026-04-01') })
	];
	const show = (query: string) => {
		const { groups, total } = browse(
			words,
			readQuery(new URLSearchParams(query)),
			new Date('2026-05-03'),
			'es'
		);
		expect(groups.flatMap((group) => group.words)).toHaveLength(total);
		return groups.map(({ name, words }) => [name, ...words.map(({ term }) => term)]);
	};

	it('groups', () => {
		expect(show('')).toEqual([
			['Czas', 'la mañana'],
			['Przyroda', 'el árbol'],
			['No topic', 'la zeta', 'zurdo']
		]);
		expect(show('group=level').map(([name]) => name)).toEqual(['Saved', 'Known']);
		expect(show('group=kind').map(([name]) => name)).toEqual(['Nouns', 'Adjectives']);
		expect(show('group=added').map(([name]) => name)).toEqual(['May 2026', 'April 2026']);
		expect(show('group=letter').map(([name]) => name)).toEqual(['Á', 'M', 'Z']);
		expect(show('group=constructor')).toEqual(show(''));
	});

	it('searches without accents, in both languages', () => {
		expect(show('q=MANANA')).toEqual([['Czas', 'la mañana']]);
		expect(show('q=leworeczny')).toEqual([['No topic', 'zurdo']]);
		expect(show('q=nothing')).toEqual([]);
	});

	it('filters', () => {
		expect(show('show=hard')).toEqual([['Przyroda', 'el árbol']]);
		expect(show('show=due')).toEqual([['No topic', 'la zeta']]);
		expect(show('show=known')).toEqual([['Czas', 'la mañana']]);
		expect(show('show=anki')).toEqual([['No topic', 'zurdo']]);
		expect(show('topic=Czas&show=saved')).toEqual([]);
	});

	it('shows a part of a long list', () => {
		const many = Array.from({ length: PAGE_SIZE + 5 }, (_, index) => word(`w${index}`));
		const page = (query: string) =>
			browse(many, readQuery(new URLSearchParams(query)), new Date(), 'es').groups[0];
		expect(page('')?.words).toHaveLength(PAGE_SIZE);
		expect(page('')?.total).toBe(PAGE_SIZE + 5);
		expect(page('pages=2')?.words).toHaveLength(PAGE_SIZE + 5);
	});

	it('counts levels', () => {
		expect(countLevels(words)).toMatchObject({ saved: 3, learning: 0, known: 1 });
	});
});

it('writes intervals like Anki', () => {
	const DAY = 24 * 60 * 60_000;
	expect([30_000, 330_000, 3 * DAY, 45 * DAY, 60 * DAY, 400 * DAY].map(formatInterval)).toEqual([
		'<1m',
		'6m',
		'3d',
		'1.5mo',
		'2mo',
		'1.1y'
	]);
});
