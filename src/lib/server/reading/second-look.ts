// What a second reader has found odd in a text: a line for each sentence that has to change, with what
// it was and what it is to be. Whatever does not fit the text is left out.

type Change = { was: string; now: string };

const oneLine = (value: unknown) =>
	typeof value === 'string' ? value.replace(/[\s\0]+/g, ' ').trim().toWellFormed() : null;

function readChange(line: string): Change | null {
	try {
		const data = Object(JSON.parse(line.trim().replace(/,$/, '')));
		const [was, now] = [oneLine(data.was), oneLine(data.now)];
		return was && now !== null && was !== now ? { was, now } : null;
	} catch {
		return null;
	}
}

/** "Ana: Hola." has who says it in front, which stays there. */
const NAME = /^[^\s:][^:]{0,39}:\s+/;
const withoutName = (line: string) => line.replace(NAME, '');
const LETTER = /[\p{L}\p{N}]/u;

/** A change says one thing better. A new text in its place is none. */
const isFair = ({ was, now }: Change) => now.length <= 60 + 2 * was.length;

export function withChanges(text: string, written: string) {
	const lines = text.split('\n');
	for (const one of written.split('\n')) {
		const change = readChange(one);
		if (!change || !isFair(change)) continue;
		const place = [change.was, withoutName(change.was)]
			.map((was) => ({ was, index: lines.findIndex((line) => line.includes(was)) }))
			.find(({ index }) => index >= 0);
		if (!place) continue;
		const { was, index } = place;
		// Copied with the name in front, and changed without.
		const isNamed = NAME.test(was);
		const now = isNamed && change.now && !NAME.test(change.now) ? NAME.exec(was)![0] + change.now : change.now;
		const line = lines[index]!.replace(was, () => (isNamed ? now : withoutName(now))).replace(/ {2,}/g, ' ').trim();
		// Somebody who has nothing left to say.
		lines[index] = LETTER.test(line.replace(/^[^:]{1,40}:\s*$/, '')) ? line : '';
	}
	return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
