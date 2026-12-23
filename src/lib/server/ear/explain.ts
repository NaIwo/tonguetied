// What to tell somebody about a word that was off, without the symbols of phonetics: another word that it
// sounded like, or the letters and a word that everybody knows the sound from, and a tip if there is one.
import type { HeardSound, HeardWord } from '../../pronunciation.ts';
import type { Learner } from '../learner.ts';
import { knownMixUps } from './mix-ups.ts';
import { twinOf } from './pairs.ts';
import { knownTips } from './tips.ts';

/** The letters for a sound, and a word to know it from. Only for languages in which sounds have names. */
const KNOWN_FROM: Record<string, Record<string, string>> = {
	en: {
		...{ p: 'p pen', b: 'b book', t: 't tea', d: 'd dog', k: 'k key', ɡ: 'g go', g: 'g go', f: 'f fish', v: 'v very' },
		...{ θ: 'th think', ð: 'th this', s: 's sun', z: 'z zoo', ʃ: 'sh shop', ʒ: 's usually', tʃ: 'ch chair' },
		...{ dʒ: 'j job', m: 'm man', n: 'n no', ŋ: 'ng song', l: 'l leg', r: 'r red', ɹ: 'r red', h: 'h house' },
		...{ w: 'w water', j: 'y yes', i: 'ee see', ɪ: 'i big', ɛ: 'e bed', æ: 'a cat', ʌ: 'u cup', ɑ: 'a father' },
		...{ ɔ: 'aw saw', ʊ: 'oo book', u: 'oo food', ə: 'a about', ɝ: 'ir bird', ɚ: 'er letter', eɪ: 'ay day' },
		...{ aɪ: 'i time', ɔɪ: 'oy boy', oʊ: 'o go', aʊ: 'ow now' }
	}
};

function named(language: string, sound: HeardSound): HeardSound {
	const known = sound.sure && sound.heard && KNOWN_FROM[language]?.[sound.heard];
	if (!known) return sound;
	const [letters = '', word = ''] = known.split(' ');
	return { ...sound, near: { letters, word } };
}

export async function explained(learner: Learner, words: HeardWord[]): Promise<HeardWord[]> {
	const { code } = learner.learning;
	const off = words.filter(({ verdict, isMissing }) => verdict === 'off' && !isMissing);
	const [tips, mixUps] = await Promise.all([
		knownTips(learner, off),
		knownMixUps(learner, off.map(({ word }) => word))
	]);
	return words.map((one) => {
		const at = off.indexOf(one);
		if (at < 0) return one;
		const like = one.like ?? twinOf(code, one.word, one.sounds);
		// One that was written beforehand is about what goes wrong most often, so not if it was something else.
		const [mostly] = mixUps[at]?.said ?? [];
		const isUsual = one.like ? one.like.toLowerCase() === mostly?.toLowerCase() : !one.sounds.some(({ sure, heard }) => sure && heard);
		const tip = tips[at] || (isUsual && mixUps[at]?.tip);
		const sounds = one.sounds.map((sound) => named(code, sound));
		return { ...one, sounds, ...(like && { like }), ...(tip && { tip }) };
	});
}
