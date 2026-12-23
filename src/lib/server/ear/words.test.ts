import { expect, it } from 'vitest';
import { placesIn } from './words.ts';

const wordsIn = (text: string, language: string) => {
	const places = placesIn(text, language);
	for (const { word, start, end } of places) expect(text.slice(start, end)).toBe(word);
	return places.map(({ word }) => word);
};

it('finds the words to say, with or without spaces between them', () => {
	expect(wordsIn('«Peut-être», dit-il… 8:30 !', 'fr')).toEqual(['Peut-être', 'dit-il', '8:30']);
	expect(wordsIn('你好，我是学生。', 'zh')).toEqual(['你好', '我是', '学生']);
	expect(wordsIn('猫が好きです。', 'ja')).toEqual(['猫が', '好きです']);
	expect(wordsIn('きって', 'ja')).toEqual(['きって']);
	expect(wordsIn('नमस्ते दुनिया', 'hi')).toEqual(['नमस्ते', 'दुनिया']);
	expect(wordsIn('…', 'es')).toEqual([]);
});
