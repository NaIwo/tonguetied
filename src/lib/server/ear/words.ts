// The words of a text to say, as they are judged one by one.

export type Place = { word: string; start: number; end: number };

/** Written without spaces between the words. */
const TOGETHER = ['zh', 'ja', 'th'];

export function placesIn(text: string, language: string): Place[] {
	if (TOGETHER.includes(language))
		return [...new Intl.Segmenter(language, { granularity: 'word' }).segment(text)].flatMap(
			({ segment, index, isWordLike }) =>
				isWordLike ? { word: segment, start: index, end: index + segment.length } : []
		);
	return [...text.matchAll(/\S+/g)].flatMap(({ 0: raw, index }) => {
		const core = /[\p{L}\p{N}](?:.*[\p{L}\p{N}])?\p{M}*/u.exec(raw);
		if (!core) return [];
		const start = index + core.index;
		return [{ word: core[0], start, end: start + core[0].length }];
	});
}
