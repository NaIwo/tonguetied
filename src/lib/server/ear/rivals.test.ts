import { describe, expect, it } from 'vitest';
import { answerWith } from '../../../test/fake-azure.ts';
import type { HeardWord, Judgement } from '../../pronunciation.ts';
import { readAnswer } from './azure.ts';
import { askAgain, habitOf, rivalsOf, type Habits } from './rivals.ts';
import { placesIn } from './words.ts';

/** With 80 for every word, or what is given. */
const judged = (language: string, text: string, scores: Record<string, number> = {}): Judgement => {
	const said = placesIn(text, language).map(({ word }) => ({ word, score: scores[word] ?? 80 }));
	return readAnswer(JSON.stringify(answerWith(said)), text, language);
};
const heard = (...asked: Parameters<typeof judged>): HeardWord[] => {
	const judgement = judged(...asked);
	return judgement.kind === 'heard' ? judgement.words : [];
};
const SAID: Record<string, string[]> = { gli: ['li', 'cli'], notte: ['note'], buona: ['bona'], foglio: ['foio', 'folio'], řeka: ['žeka'] };
const mixUps = (habits: Habits = []) => ({ habits, said: (word: string) => SAID[word.toLowerCase()] });
const texts = (text: string, scores = {}, habits: Habits = [], language = 'it') =>
	rivalsOf(language, text, heard(language, text, scores), mixUps(habits)).map((one) => one.text);

describe('rivalsOf', () => {
	it('puts what a word turns into into the text, where the word is', () => {
		expect(texts('Ecco gli amici.')).toEqual(['Ecco li amici.', 'Ecco cli amici.']);
		expect(texts('Buona notte')).toEqual(['Bona notte', 'Buona note']);
		expect(texts('řeka', {}, [], 'cs')).toEqual(['žeka']);
	});
	it('has pairs of words without asking anybody', () => {
		expect(texts('sheep, ship', {}, [], 'en')).toEqual(['ship, ship', 'sheep, sheep']);
		expect(texts('Caro', {}, [], 'es')).toEqual(['Carro']);
	});
	it('begins with the word that was most in doubt', () => {
		expect(texts('Buona notte', { notte: 70 })[0]).toBe('Buona note');
	});
	it('asks about nothing where the answer is known', () => {
		// Nothing fits so much better than nearly perfect.
		expect(texts('gli', { gli: 95 })).toEqual([]);
		expect(rivalsOf('it', 'gli', [{ ...heard('it', 'gli')[0]!, verdict: 'off' }], mixUps())).toEqual([]);
		expect(texts('La notte passa e gli amici vanno a casa')).toEqual([]);
	});
	it('begins with what they have said wrong before', () => {
		const gl = { from: 'gl', to: 'l', times: 1 };
		expect(texts('foglio')).toEqual(['foio', 'folio']);
		expect(texts('foglio', {}, [gl])).toEqual(['folio', 'foio']);
		// And knows no better for a word of which nobody has told anything.
		const both = [gl, { from: '··', to: '·', times: 2 }];
		expect(texts('sbaglio', {}, both)).toEqual(['sbalio']);
		expect(texts('battaglia', {}, both)).toEqual(['bataglia', 'battalia']);
		expect(texts('casa', {}, both)).toEqual([]);
	});
});

it('knows what became of the letters', () => {
	const habit = (word: string, other: string) => Object.values(habitOf(word, other)).join(' > ');
	expect(habit('Gli', 'li')).toBe('gl > l');
	expect(habit('figli', 'fili')).toBe('gl > l');
	expect(habit('gli', 'cli')).toBe('g > c');
	expect([habit('notte', 'note'), habit('nonno', 'nono')]).toEqual(['·· > ·', '·· > ·']);
	expect(habit('note', 'notte')).toBe('· > ··');
	expect(habit('bed', 'bet')).toBe('d > t');
	expect(habit('tür', 'tur')).toBe('ü > u');
	expect(habit('Hund', 'und')).toBe('hu > u');
	expect(habit('chat', 'cha')).toBe('at > a');
});

describe('askAgain', () => {
	const again = async (text: string, scores: Record<string, number>, language = 'it') => {
		const words = heard(language, text, scores);
		const asked: string[] = [];
		const after = await askAgain(words, rivalsOf(language, text, words, mixUps()), async (text) => {
			asked.push(text);
			return judged(language, text, scores);
		});
		return { asked, after };
	};
	it('hears which of the two it was, and goes on to the next word then', async () => {
		const { asked, after } = await again('gli buona', { gli: 70, li: 90 });
		expect(asked).toEqual(['li buona', 'gli bona']);
		expect(after).toMatchObject([{ verdict: 'off', like: 'li' }, { verdict: 'fine' }]);
	});
	it('never asks more than twice', async () => {
		expect((await again('gli foglio notte', {})).asked).toHaveLength(2);
	});
	it('finds the word again where words are written together', async () => {
		SAID['学生'] = ['雪生'];
		// These two are no word, so they are judged one by one.
		const { asked, after } = await again('我是学生。', { 学生: 70, 雪: 95, 生: 90 }, 'zh');
		expect(asked).toEqual(['我是雪生。']);
		expect(after).toMatchObject([{ word: '我是', verdict: 'fine' }, { word: '学生', verdict: 'off', like: '雪生' }]);
	});
});
