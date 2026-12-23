import type { Voice } from '../../listening.ts';
import type { Cast } from '../../natural.ts';
import type { AccountVoice } from '../elevenlabs.ts';

const GENDERS: Record<Voice, AccountVoice['gender']> = {
	woman: 'female',
	man: 'male',
	'other-woman': 'female',
	'other-man': 'male'
};

/** The better it is likely to sound in this language, the more. */
function suits({ language: own, verified, isLeaving }: AccountVoice, language: string) {
	const speaks = own.split('-')[0] === language ? 4 : verified.some((one) => one.split('-')[0] === language) ? 2 : 0;
	return speaks - (isLeaving ? 5 : 0);
}

const codeOf = (language: string) => language.split('-')[0] ?? '';
const read = ({ id, name, language }: AccountVoice) => ({ id, name, language: codeOf(language) });

/**
 * Who reads what nobody in particular says, such as a word: somebody whose own language it is, as
 * others have an accent. A learner would pick that up.
 */
export const narratorOf = (cast: Cast, language: string): Voice =>
	(Object.keys(GENDERS) as Voice[]).find((role) => cast[role]?.language === language) ?? 'woman';

/** Those that suit a language best come first. */
export const byLanguage = (voices: AccountVoice[], language: string) =>
	voices.toSorted((a, b) => suits(b, language) - suits(a, language));

export const isNative = ({ language: own }: AccountVoice, language: string) => codeOf(own) === language;

/**
 * Finds a voice for everybody, all of them different. What was chosen stays as long as it is in the
 * account. Nobody is given a voice whose own language is another one: an English one says "come" in
 * Italian as in English, whatever it is told. For whom there is nobody left, this computer reads.
 */
export function castFor(voices: AccountVoice[], language: string, chosen: Cast = {}): Cast {
	const cast: Cast = {};
	const isTaken = (id: string) => Object.values(cast).some((one) => one.id === id);
	const roles = Object.keys(GENDERS) as Voice[];
	for (const role of roles) {
		const kept = voices.find(({ id }) => id === chosen[role]?.id);
		if (kept) cast[role] = read(kept);
	}
	for (const role of roles) {
		if (cast[role]) continue;
		const found = byLanguage(voices, language).find((one) =>
			one.gender === GENDERS[role] && isNative(one, language) && !isTaken(one.id));
		if (found) cast[role] = read(found);
	}
	return cast;
}
