import { describe, expect, it } from 'vitest';
import type { Exercise } from '../../exercises/types.ts';
import { findUnit } from '../../path.ts';
import { describeKnown } from '../beginner.ts';
import { translated } from '../../components/exercises/right.ts';
import { phraseExercises } from './own.ts';
import { onlyShown, unseenIn } from './shown.ts';

const phrases = [
	{ text: 'Buongiorno.', means: 'Dzień dobry.', when: '' },
	{ text: 'Come sta?', means: 'Jak się pan ma?', when: '' },
	{ text: 'Bene, grazie. E lei?', means: 'Dobrze, dziękuję. A pan?', when: '' },
	{ text: 'Non capisco.', means: 'Nie rozumiem.', when: '', can: 2 },
	{ text: 'Può ripetere, per favore?', means: 'Może pan powtórzyć?', when: '' }
];
const lines = [{ text: 'Arrivederci, Marco!', means: 'Do widzenia, Marco!' }];
const known = describeKnown([], findUnit('first-words')!, 'it', [{ unit: 'first-words', phrases, lines }]);
const limits = { known, language: 'it', names: ['Kasia'] };
const about = { target: { name: '' }, why: 'x' };
const reply = (line: string, ...options: string[]): Exercise => ({
	...{ kind: 'reply', ...about, situation: '', lines: [{ speaker: 'Marco', text: line }] },
	options: options.map((text, index) => ({ text, wrong: index ? 'x' : '' }))
});
const gap = (sentence: string, right: string, wrong: string, meaning: string): Exercise => {
	const [before = '', after = ''] = sentence.split('___');
	return { kind: 'gap', ...about, before, after, meaning, cue: '', options: [right, wrong], accepted: [right] };
};

describe('an exercise for somebody who has only just begun', () => {
	it('is made of what they were shown', () => {
		expect(unseenIn(reply('Kasia, come sta?', 'Bene, grazie. E lei?', 'Non capisco.'), limits)).toEqual([]);
		expect(unseenIn(gap('Non ___, Marco.', 'capisco', 'ripetere', 'Nie rozumiem, Marco.'), limits)).toEqual([]);
	});

	it('never has what is usual in the topic and nobody has shown them', () => {
		expect(unseenIn(reply('Ciao! Come stai?', 'Bene, grazie. E tu?', 'Prego.'), limits)).toEqual(
			expect.arrayContaining(['ciao', 'stai', 'tu', 'prego'])
		);
		// Another form of a word they know is another word to them.
		expect(unseenIn(gap('Come ___?', 'sta', 'stai', 'Jak się pan ma?'), limits)).toEqual(['stai']);
	});

	it('can have a new word next to its meaning when they wish for the topic, but never asks for it', () => {
		const coffee = gap('Un caffè, per ___.', 'favore', 'grazie', 'Poproszę kawę.');
		expect(unseenIn(coffee, limits)).toEqual(['un', 'caffè']);
		expect(unseenIn(coffee, { ...limits, isWish: true })).toEqual([]);
		expect(unseenIn(gap('Un ___, per favore.', 'caffè', 'grazie', 'Poproszę kawę.'), { ...limits, isWish: true })).toEqual(['caffè']);
	});

	it('means what it meant in the lesson', () => {
		const order: Exercise = { kind: 'build', ...about, meaning: 'Może pan powtórzyć, proszę?', tiles: [], accepted: ['può ripetere per favore'] };
		expect(onlyShown(order, limits)).toMatchObject({ meaning: 'Może pan powtórzyć?' });
		expect(onlyShown(reply('Come sta?', 'Bene, grazie. E lei?', 'Non capisco, Marco.'), limits)).toMatchObject({
			lines: [{ means: 'Jak się pan ma?' }],
			options: [{ means: 'Dobrze, dziękuję. A pan?' }, { text: 'Non capisco, Marco.' }]
		});
	});

	it('says afterwards what everything in a reply meant, once each', () => {
		const hello = onlyShown(reply('Buongiorno.', 'Buongiorno.', 'Non capisco.'), limits)!;
		expect(translated(hello, 'Non capisco.')).toBe('> **Buongiorno.** Dzień dobry.\n> **Non capisco.** Nie rozumiem.');
		// Older ones have nobody who has written it down.
		expect(translated(reply('Buongiorno.', 'Buongiorno.', 'Non capisco.'), 'Non capisco.')).toBe('');
	});

	it('does without an example that they could not read, and keeps the rule', () => {
		const more = { rule: 'To a stranger: **sta**.', said: 'Come state?', meaning: 'Jak się macie?' };
		expect(onlyShown({ ...reply('Come sta?', 'Bene, grazie.', 'Non capisco.'), more }, limits)?.more).toEqual({ ...more, said: '', meaning: '' });
		expect(onlyShown(reply('Buonasera!', 'Buongiorno.', 'Non capisco.'), limits)).toBeNull();
	});
});

it('makes exercises of the phrases alone, those first that have not come up', () => {
	const wanted = { mode: 'choose', kinds: ['gap', 'build', 'reply', 'question'], language: 'it' } as const;
	const had = [reply('Come sta?', 'Bene, grazie. E lei?', 'Non capisco.')];
	const all = phraseExercises({ phrases, lines }, { ...wanted, had });
	expect(new Set(all.map(({ kind }) => kind))).toEqual(new Set(['gap', 'build', 'question']));
	for (const one of all) expect(unseenIn(one, limits)).toEqual([]);
	expect(all.slice(0, 3).map(({ why }) => why).join()).not.toMatch(/Come sta|E lei/);
	const [order] = phraseExercises({ phrases: phrases.slice(4), lines: [] }, { ...wanted, kinds: ['build'], had: [] });
	expect(order).toMatchObject({ kind: 'build', meaning: 'Może pan powtórzyć?', accepted: ['Può ripetere per favore'] });
	expect(phraseExercises({ phrases, lines }, { ...wanted, kinds: ['gap'], had: [] }).every(({ kind }) => kind === 'gap')).toBe(true);
	expect(all.find(({ why }) => why.includes('Non capisco'))?.target.can).toBe(2);
});
