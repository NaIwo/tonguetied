// What becomes of a reply when somebody cuts in while it is read out: what they have not heard counts as
// not said.
import { SHOWN, type Spoken } from './speech.ts';

const WORD = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;
/** The words of a text as they sound, to compare them. */
export const wordsIn = (text: string) =>
	(text.normalize('NFC').toLowerCase().match(WORD) ?? []).map((word) => word.replaceAll('’', "'"));

/**
 * The beginning of a reply up to the last word they have heard: every line before `at`, and that `share`
 * of the line itself. Null if that is all there is to hear.
 */
export function heardOf(text: string, lines: readonly Pick<Spoken, 'text'>[], at: number, share: number) {
	const now = lines[at]?.text ?? '';
	const heard = [
		...lines.slice(0, at).flatMap((line) => wordsIn(line.text)),
		...[...now.matchAll(WORD)]
			.filter(({ 0: word, index }) => index + word.length <= now.length * share)
			.flatMap(([word]) => wordsIn(word))
	];
	let end = 0;
	let start = 0;
	for (const line of text.split('\n')) {
		if (!SHOWN.test(line))
			for (const { 0: word, index } of line.matchAll(WORD)) {
				if (!heard.length) return text.slice(0, end);
				// Some of it may not have been read out at all.
				if (wordsIn(word)[0] !== heard[0]) continue;
				heard.shift();
				end = start + index + word.length;
			}
		start += line.length + 1;
	}
	return null;
}

/** The reply as it stays in the lesson, with what is only to be seen and was there to be seen. */
export function cutOff(text: string, heard: string) {
	const isOpen = heard.split('**').length % 2 === 0;
	const seen = text
		.slice(heard.length)
		.split('\n')
		.slice(1)
		.filter((line) => SHOWN.test(line));
	return [`${heard}…${isOpen ? '**' : ''}`, seen.join('\n')].filter(Boolean).join('\n\n');
}
