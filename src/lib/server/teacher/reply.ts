import type { Correction } from '../../corrections.ts';
import { toneIn } from '../tones.ts';

/** `small` if they are understood in spite of it and have not made it before. */
type Found = Correction & { small?: true };
export type Reply = {
	title: string | null;
	corrections: Found[];
	text: string;
	/** How the first sentence is said, if it is read aloud. */
	tone?: string;
};
/** What the page is told while the teacher is writing. */
export type ReplySoFar = Reply & { isSearching?: boolean };

const block = (text: string, tag: string) =>
	new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(text)?.[1] ?? null;

const OPEN = '<reply>';
const CLOSE = '</reply>';

/**
 * Reads what the teacher writes: `<title>`, `<mistakes>` and `<tone>`, all optional, and `<reply>`. Works
 * while it is still being written. Anything around the blocks, such as notes the model makes for
 * itself, is not for the learner.
 */
export function parseReply(written: string, finished = false): Reply {
	const start = written.indexOf(OPEN);
	const header = start < 0 ? written : written.slice(0, start);
	const mistakes = block(header, 'mistakes');
	const tone = toneIn(block(header, 'tone') ?? '');
	return {
		title: block(header, 'title')?.trim().slice(0, 80) || null,
		corrections: mistakes === null ? [] : parseCorrections(mistakes, finished),
		text: replyText(written, start, finished),
		...(tone && { tone })
	};
}

function replyText(written: string, start: number, finished: boolean) {
	if (start < 0) {
		// Better than no answer at all, but only once it is certain that no <reply> will follow.
		return finished ? written.replace(/^[\s\S]*<\/(title|mistakes|tone)>/, '').trim() : '';
	}
	// A cue belongs in front of it, but nobody must see one that is in here after all.
	const text = written.slice(start + OPEN.length).replace(/<tone>[\s\S]*?(?:<\/tone>\s*|$)/g, '');
	const end = text.lastIndexOf(CLOSE);
	if (end >= 0) return text.slice(0, end).trim();
	if (finished) return text.trim();
	// Never half of the closing tag.
	const half = text.lastIndexOf('<');
	return (half >= 0 && [CLOSE, '<tone>'].some((tag) => tag.startsWith(text.slice(half))) ? text.slice(0, half) : text).trim();
}

const cut = (text: string) => text.slice(0, 500);

function parseCorrections(json: string, finished: boolean): Found[] {
	let items: unknown;
	try {
		items = JSON.parse(json);
	} catch {
		if (finished) console.error('The teacher wrote corrections that are not JSON.');
		return [];
	}
	if (!Array.isArray(items)) return [];
	return items
		.filter(
			(item): item is Correction & { small?: unknown } =>
				['wrong', 'right', 'why'].every((key) => typeof item?.[key] === 'string' && item[key]) &&
				item.wrong !== item.right
		)
		.map(({ wrong, right, why, small }) => ({
			...{ wrong: cut(wrong), right: cut(right), why: cut(why) },
			...(small === true && { small })
		}));
}
