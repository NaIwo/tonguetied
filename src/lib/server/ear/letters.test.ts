import { describe, expect, it } from 'vitest';
import { lettersOf } from './letters.ts';

/** The letters of each sound, with "?" where it is not certain. */
const split = (language: string, word: string, sounds: string[]) =>
	lettersOf(language, word, sounds).map((letters) => (letters ? word.slice(letters.start, letters.end) : '?')).join(' ');
const unnamed = (count: number) => Array.from({ length: count }, () => '');

describe('English, where the sounds have names', () => {
	it.each([
		['think', 'θ ɪ ŋ k', 'th i n k'],
		['Sheep', 'ʃ i p', 'Sh ee p'],
		['leave', 'l i v', 'l ea v'],
		['likes', 'l aɪ k s', 'l i k s'],
		['quick', 'k w ɪ k', 'q u i ck'],
		['singing', 's ɪ ŋ ɪ ŋ', 's i ng i ng'],
		['finger', 'f ɪ ŋ ɡ ɚ', 'f i n g er'],
		['world', 'w ɝ l d', 'w or l d'],
		['away', 'ə w eɪ', 'a w ay'],
		['six', 's ɪ k s', 's i x x'],
		['music', 'm j u z ɪ k', 'm u u s i c'],
		['that’s', 'ð æ t s', 'th a t s'],
		['know', 'n oʊ', 'kn ow'],
		['night', 'n aɪ t', 'n igh t']
	])('%s', (word, sounds, letters) => expect(split('en', word, sounds.split(' '))).toBe(letters));

	it('says nothing where it could be either, or is written in no way it knows', () => {
		expect(split('en', 'buying', ['b', 'aɪ', 'ɪ', 'ŋ'])).toBe('b ? ? ng');
		for (const [word, sounds] of [['one', 'w ʌ n'], ['two', 't u'], ['colonel', 'k ɝ n ə l'], ['8th', 'eɪ t θ'], ['', 'a']])
			expect(split('en', word as string, (sounds as string).split(' '))).toMatch(/^[? ]+$/);
	});
});

it('needs no names for what is written as it is said', () => {
	expect(split('es', 'está', unnamed(4))).toBe('e s t á');
	expect(split('es', 'Guerra', unnamed(4))).toBe('Gu e rr a');
	expect(split('es', 'hecho', unnamed(3))).toBe('e ch o');
	expect(split('es', 'examen', unnamed(7))).toBe('e x x a m e n');
	expect(split('it', 'figlio', unnamed(4))).toBe('f i gli o');
	expect(split('it', 'notte', unnamed(4))).toBe('n o tt e');
	expect(split('it', 'notte', unnamed(5))).toBe('n o t t e');
	expect(split('it', 'ciao', unnamed(3))).toBe('ci a o');
	expect(split('it', 'farmacia', unnamed(8))).toBe('f a r m a c i a');
	expect(split('pl', 'szczęście', unnamed(6))).toBe('sz cz ę ś ci e');
	expect(split('pl', 'chodzi', unnamed(4))).toBe('ch o dz i');
	expect(split('pl', 'dziadek', unnamed(5))).toBe('dzi a d e k');
	expect(split('pl', 'herbata', unnamed(7))).toBe('h e r b a t a');
	expect(split('pl', 'kąt', unnamed(4))).toBe('k ą ą t');
	expect(split('pl', 'kwiat', unnamed(5))).toBe('k w i a t');
	expect(split('pl', 'kwiat', unnamed(4))).toBe('k wi a t');
	expect(split('pl', 'morze', unnamed(4))).toBe('m o rz e');
});

it('says nothing when the sounds do not add up, or about other languages', () => {
	expect(split('es', 'bien', unnamed(3))).toBe('? ? ?');
	expect(split('es', 'está'.normalize('NFD'), unnamed(4))).toBe('? ? ? ?');
	expect(split('de', 'Hund', unnamed(4))).toBe('? ? ? ?');
	// Only one of the two is doubled, and nobody knows which.
	expect(split('it', 'cappello', unnamed(7))).toMatch(/^c a \?.*o$/);
	expect(lettersOf('en', 'a'.repeat(500), unnamed(500))).toHaveLength(500);
});
