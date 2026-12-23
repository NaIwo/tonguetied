// How something is said, for voices that can act. Claude gives a cue where it writes the words, in
// the same answer; a voice gets it, and nobody ever sees it.
import type { Level } from '../levels.ts';
import type { Cue } from '../reading.ts';
import { isTone } from '../speech.ts';

/** What nobody at the beginning could follow. */
const CLEARLY: Record<Level, string> = {
	A1: 'They are a beginner and have to catch every word, so every word stays loud, clear and unhurried: no whispering, shouting, crying, mumbling, stammering or laughing while speaking. A sigh or a short laugh in front of the words is fine.',
	A2: 'They have to catch every word, so every word stays clear: no whispering, shouting, crying, mumbling, stammering or laughing while speaking. A sigh or a short laugh in front of the words is fine.',
	B1: 'They have to be able to follow, so whispering, shouting or a voice that breaks come only with a few words that nothing depends on.',
	B2: 'Whispering, shouting or a voice that breaks only where the scene cannot do without.',
	C1: 'Whispering, shouting or a voice that breaks only where the scene cannot do without.',
	C2: 'Whispering, shouting or a voice that breaks only where the scene cannot do without.'
};

/** When there is a cue and what is in it, for every prompt that asks for some. */
export const toneRules = (level: Level) => `- A cue is one or two English words in small letters that tell an actor how to say what follows: a feeling or a manner such as annoyed, relieved, embarrassed, dryly, reassuring, proud, or a sound of the voice, sighs or laughs. The one that fits this very moment, and nothing one sees or does, no music or noise, no accent, no speed.
- Most lines are plain. The voice hears by itself what a question, a greeting, thanks or an exclamation mark sounds like. A cue is only for words that somebody who sees nothing else would say wrongly, because what is meant comes from the situation: irony, a disappointment one tries to hide, relief after a long wait. None where the words say it themselves: "ugh" needs no sigh, and "hm, well…" is hesitant already.
- When somebody is angry, moved or let down, one should hear it: in a lively conversation in every fourth or fifth line, in a quiet one not at all. They are real people and not a cartoon: small feelings, and none that the words do not have. Each cue comes only once, and never in two lines in a row.
- ${CLEARLY[level]}`;

/** Empty if a voice might not know what to do with it. */
export function toneIn(text: string) {
	const tone = text.replace(/[[\]\s/.…!?&-]+/g, ' ').trim().toLowerCase();
	return isTone(tone) ? tone : '';
}

/** With whatever room is around it. One that is too long or odd is not used, but not shown either. */
const INSIDE = "\\[(?=[^\\]]{0,59}\\p{Script=Latin})([\\p{Script=Latin} ,;/.…!?&’'-]{2,60})\\]";
const CUE = new RegExp(`(^|\\n)${INSIDE}\\s*|( ?)${INSIDE}( ?)`, 'gu');

/** Takes the cues out of a text, and says where in the rest each of them was. */
export function takeCues(text: string) {
	const cues: Cue[] = [];
	let body = '';
	let end = 0;
	for (const { 0: all, 1: line, 2: first, 3: before, 4: later, 5: after, index } of text.matchAll(CUE)) {
		body += text.slice(end, index) + (line ?? (before && after));
		end = index + all.length;
		const tone = toneIn(first ?? later ?? '');
		if (tone) cues.push({ start: body.length, tone });
	}
	return { text: body + text.slice(end), cues };
}

/** The text alone, also while it is being written and the last cue is not complete yet. */
export const withoutCues = (text: string) => takeCues(text).text.replace(/ ?\[[^\]\n]*$/, '');
