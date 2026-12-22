export type Correction = { wrong: string; right: string; why: string };
export type Reply = { title: string | null; corrections: Correction[]; text: string };

const HEADER = /^\s*<(title|mistakes)>([\s\S]*?)<\/\1>/;

/**
 * Reads what the teacher writes: `<title>` and `<mistakes>` blocks, both optional, followed by
 * the text of the reply. Works while it is still being written, without ever showing half a tag.
 */
export function parseReply(written: string, finished = false): Reply {
	const reply: Reply = { title: null, corrections: [], text: '' };
	let rest = written;
	for (let match; (match = HEADER.exec(rest)); rest = rest.slice(match[0].length)) {
		const [, tag, content = ''] = match;
		if (tag === 'title') reply.title = content.trim().slice(0, 80) || null;
		else reply.corrections = parseCorrections(content, finished);
	}
	rest = rest.trim();
	const unfinished = ['<title>', '<mistakes>'].some(
		(tag) => rest && (rest.startsWith(tag) || tag.startsWith(rest))
	);
	if (!unfinished) reply.text = rest;
	return reply;
}

const cut = (text: string) => text.slice(0, 500);

function parseCorrections(json: string, finished: boolean): Correction[] {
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
			(item): item is Correction =>
				['wrong', 'right', 'why'].every((key) => typeof item?.[key] === 'string' && item[key]) &&
				item.wrong !== item.right
		)
		.map(({ wrong, right, why }) => ({ wrong: cut(wrong), right: cut(right), why: cut(why) }));
}
