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
export type ReplySoFar = Reply & {
	isSearching?: boolean;
	/** Nothing more will come in `text`, although the teacher is not done. */
	isWhole?: boolean;
};

/** Now and then the model closes one with the tag of the reply. */
const block = (text: string, tag: string) =>
	new RegExp(`<${tag}>([\\s\\S]*?)</(?:${tag}|reply)>`).exec(text)?.[1] ?? null;

const OPEN = '<reply>';
const CLOSE = '</reply>';

/**
 * Reads what the teacher writes: `<title>`, `<mistakes>` and `<tone>`, all optional, and `<reply>`,
 * which comes before the first two when it is read out. Works while it is still being written. Anything
 * around the blocks, such as a `<plan>` and other notes the model makes for itself, is not for the learner.
 */
export function parseReply(written: string, finished = false): Reply {
	const start = written.indexOf(OPEN);
	const around = start < 0 ? written : written.slice(0, start) + written.slice(endOf(written, start));
	const mistakes = block(around, 'mistakes');
	const tone = toneIn(block(around, 'tone') ?? '');
	return {
		title: block(around, 'title')?.trim().slice(0, 80) || null,
		corrections: mistakes === null ? [] : parseCorrections(mistakes, finished),
		text: replyText(written, start, finished),
		...(tone && { tone })
	};
}

/**
 * Where a reply that begins at `start` is over. Whoever forgets to close it goes on with the next block, and
 * whoever writes another one is too late, as the first was seen or heard already.
 */
function endOf(written: string, start: number) {
	const next = written.slice(start).search(/\n<(?:mistakes|title)>|<\/reply>\n[^<]*\n<reply>/);
	const limit = next < 0 ? written.length : start + next;
	const end = written.slice(0, limit).lastIndexOf(CLOSE);
	return end > start ? end : limit;
}

/** Whether all of the reply is there. */
export const isWhole = (written: string) => {
	const start = written.indexOf(OPEN);
	return start >= 0 && endOf(written, start) < written.length;
};

function replyText(written: string, start: number, finished: boolean) {
	if (start < 0) {
		// Better than no answer at all, but only once it is certain that no <reply> will follow.
		return finished ? written.replace(/<(title|mistakes|tone|plan)>[\s\S]*?<\/\1>/g, '').trim() : '';
	}
	// A cue belongs in front of it, but nobody must see one that is in here after all.
	const text = written
		.slice(start + OPEN.length, endOf(written, start))
		.replace(/<tone>[\s\S]*?(?:<\/tone>\s*|$)/g, '');
	if (finished || isWhole(written)) return text.trim();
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
