// How the built-in voices get a line: in parts that are said in one go each, see `voice/`.
import { sentencesOf } from '../../sentences.ts';
import { inWords } from './numbers.ts';

/** In a row of sentences as short as "Sí. No. Vale." the model swallows some of them. */
const SHORT = 20;
/** Longer ones are said in several goes, so that it shows whether the model gets on. */
const PART_MAX = 300;

/** The parts of a text to be read one by one: whatever is next to a very short sentence. */
export function partsOf(text: string, language: string) {
	const parts: string[] = [];
	let wasShort = true;
	for (const { segment } of sentencesOf(text, language)) {
		const isShort = segment.trim().length < SHORT;
		const isFull = (parts.at(-1)?.length ?? 0) + segment.length > PART_MAX;
		if (parts.length && !isShort && !wasShort && !isFull) parts[parts.length - 1] += segment;
		else if (/[\p{L}\p{N}]/u.test(segment)) parts.push(segment);
		else if (parts.length) parts[parts.length - 1] += segment;
		else continue;
		wasShort = isShort;
	}
	return parts.map((part) => part.trim());
}

/** What `voice/` takes at most. */
const TEXT_MAX = 1000;

/** What a built-in voice is given to read: a part in each line, with the numbers in words. */
export function toRead(text: string, language: string) {
	const parts = partsOf(text, language);
	const words = parts.map((part) => inWords(part, language)).join('\n');
	// A line full of long numbers. They are said badly then, but they are said.
	return words.length <= TEXT_MAX ? words : parts.join('\n');
}
