// Now and then Claude writes a letter of another alphabet that looks just the same: "resztа" with a
// Cyrillic "а". Nobody could ever type that word right, find it again or have it read out.

const LATIN = 'aceijopxyABCEHIJKMOPTXY';
const CYRILLIC = 'асеіјорхуАВСЕНІЈКМОРТХУ';
const swap = (from: string, to: string) => new Map([...from].map((letter, index) => [letter, [...to][index]]));
const TO_LATIN = swap(CYRILLIC, LATIN);
const TO_CYRILLIC = swap(LATIN, CYRILLIC);

const MIXED = /(?<!\p{L})(?=\p{L}*\p{Script=Latin})(?=\p{L}*\p{Script=Cyrillic})\p{L}+/gu;
const isLatin = (letter: string) => /\p{Script=Latin}/u.test(letter);

/** Puts right the words that are in two alphabets and can only be meant in one of them. */
export const inOneAlphabet = (text: string) =>
	text.replace(MIXED, (word) => {
		const letters = [...word];
		const canBeLatin = letters.every((letter) => isLatin(letter) || TO_LATIN.has(letter));
		const canBeCyrillic = letters.every((letter) => !isLatin(letter) || TO_CYRILLIC.has(letter));
		if (canBeLatin === canBeCyrillic) return word;
		const twins = canBeLatin ? TO_LATIN : TO_CYRILLIC;
		return letters.map((letter) => twins.get(letter) ?? letter).join('');
	});
