// Which letters of a word stand for a sound of it, to show somebody what was off without the symbols of
// phonetics. Every way of spelling the sounds with the word is tried, and a sound only gets the letters
// that it has in all of them: nothing is marked rather than the wrong letter.

/** From the first letter on, up to and without the second. */
export type Letters = { start: number; end: number };

/** So many sounds from here on are written with so many letters. */
type Step = { sounds: number; letters: number };
type Steps = (rest: string, before: string, sounds: string[]) => Step[];

const CONSONANTS: Record<string, string> = {
	...{ p: 'p pp', b: 'b bb', t: 't tt ed', ɾ: 't tt d dd', d: 'd dd ed', k: 'k c ck cc ch q', ɡ: 'g gg gh' },
	...{ m: 'm mm mb mn', n: 'n nn kn gn', ŋ: 'ng n', l: 'l ll', r: 'r rr wr rh', h: 'h wh', w: 'w wh u', j: 'y i' },
	...{ f: 'f ff ph gh', v: 'v', θ: 'th', ð: 'th', s: 's ss c sc', z: 'z zz s ss' },
	...{ ʃ: 'sh s ss c ch t', ʒ: 's z g', tʃ: 'ch tch t', dʒ: 'j g dg' }
};
const SAME: Record<string, string> = { ɹ: 'r', g: 'ɡ', ɫ: 'l' };
const VOWEL = /^[aeiouy]{1,4}(w|gh)?$/;
const VOWEL_WITH_R = /^[aeiouy]*r{1,2}e?$/;

const upTo = (rest: string, most: number, isIt: (letters: string) => boolean) =>
	Array.from({ length: Math.min(most, rest.length) }, (_, index) => index + 1).filter((length) =>
		isIt(rest.slice(0, length))
	);

const english: Steps = (rest, before, [name = '', following = '']) => {
	const steps: Step[] = [];
	// "like", "likes"
	if (/^es?$/.test(rest) && /[^aeiouy]$/.test(before)) steps.push({ sounds: 0, letters: 1 });
	if (!name) return steps;
	const spelled = CONSONANTS[SAME[name] ?? name]?.split(' ');
	const isWritten = (letters: string) =>
		spelled?.includes(letters) ?? (/[ɚɝ]/.test(name) ? VOWEL_WITH_R : VOWEL).test(letters);
	for (const letters of upTo(rest, 6, isWritten)) steps.push({ sounds: 1, letters });
	if (/^x/.test(rest) && /^(ks|[ɡg]z)$/.test(name + following)) steps.push({ sounds: 2, letters: 1 });
	// "use", "few"
	if (name === 'j' && /^u/.test(following) && /^[ue]/.test(rest))
		for (const letters of upTo(rest, 4, (some) => VOWEL.test(some))) steps.push({ sounds: 2, letters });
	return steps;
};

/** For languages that write what they say, so that it is enough to know how many sounds there are. */
const asWritten =
	(together: RegExp, more: (rest: string) => Step[] = () => []): Steps =>
	(rest) => {
		const [letters] = together.exec(rest) ?? [];
		return [
			/^h/.test(rest) ? { sounds: 0, letters: 1 } : { sounds: 1, letters: letters?.length ?? 1 },
			...more(rest)
		];
	};

const SPELLINGS: Record<string, Steps> = {
	en: english,
	es: asWritten(/^(ch|ll|rr|[qg]u(?=[eéií]))/, (rest) => (/^x/.test(rest) ? [{ sounds: 2, letters: 1 }] : [])),
	it: asWritten(/^([cg]h|gn|gl(?=i)|sc(?=[eèéi]))/, (rest) => {
		const steps: Step[] = [];
		// Nobody hears the "i" of "ciao", but that of "farmacia".
		const [soft] = /^(gli|sci|[cg]i)(?=[aeouàèéòù])/.exec(rest) ?? [];
		if (soft) steps.push({ sounds: 1, letters: soft.length });
		if (/^([^aeiou])\1/.test(rest)) steps.push({ sounds: 1, letters: 2 });
		return steps;
	})
};

/** For every sound of a word its letters, or null where that is not certain. */
export function lettersOf(language: string, word: string, sounds: string[]): (Letters | null)[] {
	const nothing = sounds.map(() => null);
	const text = word.toLowerCase();
	const spelling = SPELLINGS[language];
	if (!spelling || text !== word.normalize('NFC').toLowerCase() || text.length !== word.length) return nothing;
	const names = sounds.map((name) => name.replace(/[ˈˌː]/g, ''));

	const found: (Letters | null | undefined)[] = sounds.map(() => undefined);
	const known = new Map<string, boolean>();
	/** Whether the rest works out. If so, what it means for the sounds is in `found`. */
	const goesOn = (sound: number, at: number): boolean => {
		if (at === text.length) return sound === sounds.length;
		const place = `${sound} ${at}`;
		const before = known.get(place);
		if (before !== undefined) return before;
		const rest = text.slice(at);
		const steps = /^['’-]/.test(rest)
			? [{ sounds: 0, letters: 1 }]
			: /^\p{L}/u.test(rest)
				? spelling(rest, text.slice(0, at), names.slice(sound))
				: [];
		let isIt = false;
		for (const step of steps) {
			const [next, end] = [sound + step.sounds, at + step.letters];
			if (next > sounds.length || !goesOn(next, end)) continue;
			isIt = true;
			for (let one = sound; one < next; one++) {
				const other = found[one];
				const isSame = other === undefined || (other?.start === at && other.end === end);
				found[one] = isSame ? { start: at, end } : null;
			}
		}
		known.set(place, isIt);
		return isIt;
	};
	return goesOn(0, 0) ? found.map((letters) => letters ?? null) : nothing;
}
