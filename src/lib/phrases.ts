// Finding what there is to learn in a message of the teacher, which is Markdown.

/** The same text without the marks of Markdown, one block on a line. */
export const plain = (markdown: string) =>
	markdown
		.replace(/^\s*(>|[-*]\s|\d+\.\s|#+\s)\s*/gm, '')
		.replace(/^\|?[\s:|-]+\|[\s:|-]*$/gm, '')
		.replace(/\*\*|__|`/g, '')
		.replace(/\s*\|\s*/g, ' | ');

const PHRASES_MAX = 12;

/** The words and phrases in bold, each once. */
export function phrasesIn(markdown: string) {
	const phrases = [...markdown.matchAll(/\*\*([^*\n]+)\*\*/g)]
		.map(([, phrase = '']) => phrase.replace(/^[\s¡¿"'„“]+|[\s.,:;!?…"'”“]+$/g, ''))
		.filter((phrase) => /\p{L}/u.test(phrase));
	return [...new Map(phrases.map((phrase) => [phrase.toLowerCase(), phrase])).values()].slice(
		0,
		PHRASES_MAX
	);
}

/** The sentence a phrase was found in, for looking it up later. */
export function sentenceWith(markdown: string, phrase: string) {
	const wanted = phrase.toLowerCase();
	const line = plain(markdown)
		.split('\n')
		.find((line) => line.toLowerCase().includes(wanted));
	if (!line) return '';
	const sentence = line
		.split(/(?<=[.!?…])\s+/)
		.find((sentence) => sentence.toLowerCase().includes(wanted));
	return (sentence ?? line).trim();
}

/** The lines of "To remember": a phrase in bold and what it means. */
export const examplesIn = (markdown: string) =>
	[...markdown.matchAll(/^\s*>\s*\*\*([^*\n]+)\*\*\s*(.*)$/gm)].map(([, term = '', meaning = '']) => ({
		term: term.trim(),
		meaning: meaning.replace(/^[–—:-]\s*/, '').trim()
	}));

const ENDING_MAX = 200;

/**
 * The last paragraph, which is the question that waits for an answer. Nothing if that is a table or a
 * list, or too long to stand anywhere else.
 */
export function endingOf(markdown: string) {
	const last = markdown.trim().split(/\n\s*\n/).at(-1) ?? '';
	return last.length > ENDING_MAX || /^\s*([>|#`]|[-*+]\s|\d+[.)]\s)/m.test(last) ? '' : last;
}
