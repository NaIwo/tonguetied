import { describe, expect, it } from 'vitest';
import { FIRST_WORDS } from '../path/words.ts';
import { chaptersOf, findUnit, unitsOf, type Unit } from '../path.ts';
import { describeKnown, knownRules, newIn, pickMoment } from './beginner.ts';

const LANGUAGES = ['en', 'es', 'de', 'fr', 'it', 'pl'];
const unit = (id: string) => findUnit(id)!;
const A1 = unitsOf('A1');
const before = (one: Unit) => A1.slice(0, A1.indexOf(one));
const knownAt = (id: string, language = 'it') => describeKnown(before(unit(id)), unit(id), language);

describe('what somebody can know', () => {
	it('has the words of every topic of the first two chapters, in every language', () => {
		const topics = chaptersOf('A1').slice(0, 2).flatMap(({ units }) => units).filter(({ reviews }) => !reviews);
		for (const { id } of topics)
			for (const language of LANGUAGES) expect(FIRST_WORDS[id]?.[language]?.split(';').length, `${id} ${language}`).toBeGreaterThan(8);
	});

	it('is the topics behind them and the one they are on, and grows with them', () => {
		const first = knownAt('first-words');
		expect(first).toMatchObject({ isNew: true, grown: 0 });
		expect(first.text).toContain('buongiorno');
		expect(first.text).not.toContain('mi chiamo');
		const second = knownAt('about-me');
		expect(second.units.map(({ id }) => id)).toEqual(['first-words', 'about-me']);
		expect(second.text).toContain('mi chiamo');
		const all = A1.map(({ id }) => knownAt(id));
		expect(all.map(({ grown }) => grown)).toEqual(all.map(({ grown }) => grown).toSorted((a, b) => a - b));
		expect(all.at(-1)).toMatchObject({ isNew: false, grown: 1 });
	});

	it('is no longer only phrases once they are past the first chapters, or read about something later', () => {
		const late = chaptersOf('A1')[2]!.units[0]!;
		expect(knownAt(late.id).isNew).toBe(false);
		expect(describeKnown([], late, 'it').isNew).toBe(false);
	});

	it('is only what a guided lesson has shown, where there was one', () => {
		const rule = { title: '', text: 'To a friend: **scusa**.', table: [], examples: [], trap: 'Not **stai**.' };
		const shown = [
			{ unit: 'first-words', phrases: [{ text: 'Un attimo, per favore.', means: 'One moment, please.' }], rule, lines: [{ text: 'Grazie!' }] },
			// Not one of the topics behind them.
			{ unit: 'cafe', phrases: [{ text: 'Il conto!' }] }
		];
		const known = describeKnown([], unit('first-words'), 'it', shown);
		const [had = '', unseen = ''] = known.text.split('[What they have not seen yet');
		expect(had).toContain('Un attimo, per favore. (One moment, please.)');
		expect(had).toMatch(/scusa.*Grazie!/);
		expect(had).not.toMatch(/buongiorno|conto|stai/);
		expect(unseen).toMatch(/buongiorno.*come stai/);
		expect(unseen).not.toContain('per favore; ');
		const news = (text: string, known = describeKnown([], unit('first-words'), 'it', shown)) => newIn(text, known, 'it');
		expect(news('Un attimo! Scusa, il conto.')).toEqual([]);
		expect(news('Buongiorno, un attimo!')).toEqual(['buongiorno']);
		expect(news('Un attimo!', knownAt('first-words'))).toContain('attimo');
		// What was behind them already when they came, nobody has shown them here.
		expect(describeKnown([unit('first-words')], unit('about-me'), 'it', [{ ...shown[0]!, unit: 'about-me' }]).text).toContain('buongiorno');
	});

	it('tells a form they have not seen from one they have', () => {
		const known = describeKnown([], unit('first-words'), 'it', [{ unit: 'first-words', phrases: [{ text: 'Scusi, Hotel Roma?' }] }]);
		expect(newIn('Scusa!', known, 'it')).toEqual([]);
		expect(newIn('Scusa!', known, 'it', { isExact: true })).toEqual(['scusa']);
		expect(newIn('Taxi!', known, 'it', { isExact: true, meaning: 'Taxi!' })).toEqual([]);
	});

	it('is a hard limit only at the very beginning', () => {
		const them = { learning: { code: 'it', name: 'Italian' }, native: { code: 'en', name: 'English' } } as never;
		expect(knownRules(knownAt('first-words'), them, 3)).toContain('not one word more');
		expect(knownRules(knownAt(A1.at(-1)!.id), them, 3)).not.toContain('not one word more');
		expect(knownRules(knownAt('first-words'), them, 0)).toContain('Nothing is new');
	});
});

describe('words that no topic has had', () => {
	const news = (text: string, id = 'first-words', language = 'it') => newIn(text, knownAt(id, language), language);

	it('are found, each once', () => {
		expect(news('Buongiorno! Il treno parte. Il treno!')).toEqual(['il', 'treno', 'parte']);
		expect(news('Ciao, come stai? Ah, bene, grazie. Mhm.')).toEqual([]);
	});

	it('are not names or who speaks', () => {
		expect(news('Marta: Ciao!\n\nLuca: Ciao, Marta. A domani, Giulia!')).toEqual([]);
		// The first word of a sentence has a capital anyway.
		expect(news('Treno?')).toEqual(['treno']);
	});

	it('are not other forms of what they know', () => {
		expect(news('Miło mi. Jestem nauczycielką.', 'about-me', 'pl')).toEqual([]);
		expect(news('Narzeczony ma pierścionek.', 'about-me', 'pl')).toEqual(expect.arrayContaining(['narzeczony', 'pierścionek']));
	});
});

it('sends two people somewhere, not always to the same place', () => {
	expect(new Set(Array.from({ length: 60 }, pickMoment)).size).toBeGreaterThan(3);
});
