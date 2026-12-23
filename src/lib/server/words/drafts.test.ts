import { expect, it } from 'vitest';
import type { WordKind } from '../../words.ts';
import { readWords, withoutNeighbours } from './drafts.ts';

const word = (term: string, meaning: string, related: string[] = [], kind: WordKind = 'noun') =>
	JSON.stringify({ term, meaning, kind, related: related.map((term) => ({ term, how: 'similar' })) });

it('does not call two things similar that only belong to the same place', () => {
	const written = [
		word('la cuchara', 'spoon', ['el tenedor', 'el cuchillo']),
		word('el tenedor', 'fork', ['La cuchara']),
		word('el cuchillo', 'knife'),
		word('ordeñar', 'to milk', ['la vaca'], 'verb'),
		word('la vaca', 'cow'),
		// These do mean nearly the same.
		word('el sofá', 'sofa, couch', ['el diván']),
		word('el diván', 'couch (without a back)'),
		word('chillar', 'to scream', ['gritar'], 'verb'),
		word('gritar', 'to shout', [], 'verb'),
		// Nobody knows what this one means.
		word('la nevera', 'fridge', ['el frigorífico'])
	];
	const similar = withoutNeighbours(readWords(written.join('\n')), 'es')
		.filter(({ related }) => related.length)
		.map(({ term, related }) => `${term} ${related.map((other) => other.term)}`);
	expect(similar).toEqual(['el sofá el diván', 'chillar gritar', 'la nevera el frigorífico']);
	const [family] = withoutNeighbours(
		readWords('{"term": "el cucharón", "meaning": "ladle", "related": [{"term": "la cuchara", "how": "family"}]}\n' + written[0]),
		'es'
	);
	expect(family?.related).toHaveLength(1);
});

it('does not call words easy to mix up that have nothing in common', () => {
	const related = (term: string, others: string[], kind: WordKind = 'noun', language = 'es') => {
		const all = others.map((term) => ({ term, how: 'confusable' }));
		const [found] = withoutNeighbours(readWords(JSON.stringify({ term, meaning: 'x', kind, related: all })), language);
		return found?.related.map(({ term }) => term);
	};
	expect(related('la vaca', ['el toro', 'la baca'])).toEqual(['la baca']);
	expect(related('el hombro', ['el hombre', 'la espalda'])).toEqual(['el hombre']);
	// People do mix these up, for another reason.
	expect(related('ser', ['estar'], 'verb')).toEqual(['estar']);
	// These sound the same but for the tone.
	expect(related('糖', ['汤'], 'noun', 'zh')).toEqual(['汤']);
});
