// The words of a text to say, as they are judged one by one.

export type Place = { word: string; start: number; end: number };

/** Written without spaces between the words. */
const TOGETHER = ['zh', 'ja', 'th'];

export function placesIn(text: string, language: string): Place[] {
	if (TOGETHER.includes(language)) return placesTogether(text, language);
	return [...text.matchAll(/\S+/g)].flatMap(({ 0: raw, index }) => {
		const core = /[\p{L}\p{N}](?:.*[\p{L}\p{N}])?\p{M}*/u.exec(raw);
		if (!core) return [];
		const start = index + core.index;
		return [{ word: core[0], start, end: start + core[0].length }];
	});
}

function placesTogether(text: string, language: string) {
	const places: Place[] = [];
	const segments = new Intl.Segmenter(language, { granularity: 'word' }).segment(text);
	for (const { segment, index, isWordLike } of segments) {
		if (!isWordLike) continue;
		const last = places.at(-1);
		const end = index + segment.length;
		// In Japanese endings are said with the word before them, and "きって" would be cut in two.
		if (last?.end === index && /^\p{sc=Hiragana}+$/u.test(segment)) {
			last.word += segment;
			last.end = end;
		} else places.push({ word: segment, start: index, end });
	}
	return places;
}
