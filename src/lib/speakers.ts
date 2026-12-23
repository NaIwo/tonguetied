// Who says what in a conversation, and on which side of it they are.
export type Side = 0 | 1;

/**
 * "Ana: Hola." What stands in front of the colon is short and begins with a capital, in alphabets that
 * have them. Behind the colon there is a space, or it is one of the wide ones: "10:30" is a time.
 */
const TURN =
	/^((?=[\p{Lu}\p{Lt}\p{Lo}])[\p{L}\p{M}\p{N}.'’\- ]{1,30}?(?: ?[(\uff08][^()\uff08\uff09]{1,30}[)\uff09])?)\s?(?::\s+|\uff1a\s*)(?=\S)/u;

/** "Ana (sonríe)" is still Ana. */
const who = (name: string) => name.replace(/ ?[(\uff08].*/, '').toLocaleLowerCase();

/** Two people take turns on two sides. Somebody new gets the other side than who has just spoken. */
export function sidesOf(names: string[]): Side[] {
	const sides = new Map<string, Side>();
	let last: Side = 1;
	return names.map((name) => {
		last = sides.get(who(name)) ?? (last ? 0 : 1);
		sides.set(who(name), last);
		return last;
	});
}

/** Where the name ends in the line, and where what they say begins. */
export type Turn = { side: Side; name: number; speech: number };

/**
 * Which of these lines are said by whom, or null. A list looks the same, "Tiempo: 20 minutos", but
 * nobody in it comes back. Who speaks only once counts next to somebody who does.
 */
export function turnsOf(lines: string[]): (Turn | null)[] {
	const found = lines.map((line) => TURN.exec(line));
	const names = found.map((match) => who(match?.[1] ?? ''));
	const isBack = names.map((name, index) => name !== '' && names.indexOf(name) !== names.lastIndexOf(name));
	const isTurn = names.map(
		(name, index) => name !== '' && Boolean(isBack[index] || isBack[index - 1] || isBack[index + 1])
	);
	const speakers = names.filter((_, index) => isTurn[index]);
	if (new Set(speakers).size < 2) return lines.map(() => null);
	const sides = sidesOf(speakers);
	return found.map((match, index) =>
		match?.[1] && isTurn[index]
			? { side: sides.shift() ?? 0, name: match[1].length, speech: match[0].length }
			: null
	);
}
