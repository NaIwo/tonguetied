// Has lines read aloud: by the voices of ElevenLabs for people who have entered a key, otherwise by
// the ones on this computer. The app works without either: then a browser reads, or nobody.
import { createHash } from 'node:crypto';
import { speakable, SPOKEN_LANGUAGES, type Spoken } from '../../speech.ts';
import { voiceLimit } from '../limits.ts';
import { describeError } from '../log.ts';
import { SoundCache } from './cache.ts';
import { hasLocalVoice, isInTheMaking, isLocalUp, isWorthAsking, readLater, readNow } from './local.ts';
import { narratorOf } from './cast.ts';
import { buy, canHear, getNatural, isLate, learnLanguages, modelOf, offerFor, tagOf } from './natural.ts';

/** Change it with anything in `voice/` that changes how a line sounds. */
const MODEL = 'supertonic-3-int8/3';
/** Nobody waits longer for a tap to be answered. The sound is still finished and kept. */
const PATIENCE = 20_000;

/** Part of the address, so that no browser goes on playing what it kept of other voices. */
const TAG = createHash('sha256').update(MODEL).digest('hex').slice(0, 8);

const sounds = new SoundCache();

const keyOf = ({ text, language, voice = 'woman' }: Spoken) =>
	createHash('sha256').update(JSON.stringify([MODEL, language, voice, text])).digest('hex');

/** What somebody has paid for goes with their account. */
const keeper = (key: string, userId?: string) => (sound: Buffer) =>
	sounds
		.write(key, sound, userId)
		.catch((error) => console.error(`Sounds cannot be kept: ${describeError(error)}`));

/** `busy` when this person has asked for too much, `silent` when nobody can read it now. */
export type Unheard = 'busy' | 'silent';
export type Sound = {
	/** The same key is always the same sound. */
	key: string;
	sound: Buffer;
	/** This computer reads for ElevenLabs. The next time it may be different. */
	isStandIn: boolean;
};

/**
 * The sound of a line somebody waits for, as an MP3. The text has to be `speakable`. Nothing new is
 * paid for unless `mayBuy`.
 */
export async function soundOf(userId: string, line: Spoken, mayBuy = true): Promise<Sound | Unheard> {
	// Before anything else, as this is the order they have tapped in.
	const tappedAt = performance.now();
	const offer = await offerFor(userId, line);
	let isCounted = false;
	const key = keyOf(line);
	// Players fetch a sound in several parts, and must not be given the rest of another one.
	const goesOn = offer && offer !== 'unknown' && isLate(offer) && (await sounds.has(key));
	if (offer && offer !== 'unknown' && !goesOn) {
		const kept = await sounds.read(offer.key);
		if (kept) return { key: offer.key, sound: kept, isStandIn: false };
		if (mayBuy) {
			if (!voiceLimit.hit(userId)) return 'busy';
			isCounted = true;
			const sound = await buy(offer, {
				read: () => sounds.read(offer.key),
				keep: keeper(offer.key, userId)
			});
			if (sound) return { key: offer.key, sound, isStandIn: false };
		}
	}
	// They want to know how one voice sounds, and not another one.
	if (line.as || !SPOKEN_LANGUAGES.includes(line.language)) return 'silent';

	const heard = (sound: Buffer): Sound => ({ key, sound, isStandIn: offer !== null });
	const kept = await sounds.read(key);
	if (kept) return heard(kept);
	if (!isWorthAsking()) return 'silent';
	if (!isCounted && !isInTheMaking(key) && !voiceLimit.hit(userId)) return 'busy';

	let timer: ReturnType<typeof setTimeout> | undefined;
	const late = new Promise<Unheard>((resolve) => {
		timer = setTimeout(resolve, PATIENCE, 'silent');
	});
	return Promise.race([readNow(userId, { key, line, tappedAt }, keeper(key)).then(heard), late])
		.catch((error): Unheard => {
			console.error(`Nothing to hear: ${describeError(error)}`);
			return 'silent';
		})
		.finally(() => clearTimeout(timer));
}

/** Has lines made before somebody asks for them, unless that would cost them something. */
export async function prepareSounds(userId: string, lines: Spoken[]) {
	if (!hasLocalVoice()) return;
	const natural = await getNatural(userId);
	const isNatural = Boolean(natural && modelOf(natural));
	const isAnybody = new Set(lines.map(({ voice = 'woman' }) => voice)).size === 1;
	/** Those lines this computer reads anyway, as there is nobody in the account for them. */
	const isOurs = ({ language, voice = 'woman' }: Pick<Spoken, 'language' | 'voice'>) => {
		const cast = natural?.casts[language];
		return !isNatural || Boolean(cast && !cast[isAnybody && voice === 'woman' ? narratorOf(cast, language) : voice]);
	};
	for (const { text, ...rest } of lines) {
		if (!isOurs(rest)) continue;
		const line = { ...rest, text: speakable(text) };
		const key = keyOf(line);
		if (line.text && !(await sounds.has(key))) readLater({ key, line }, keeper(key));
	}
}

/** What a page has to know about the voices of somebody. */
export async function getVoice(userId: string, language = '') {
	const natural = await getNatural(userId);
	const isNatural = Boolean(natural && modelOf(natural));
	const cast = natural && isNatural && natural.casts[language] && (await learnLanguages(userId, natural, language));
	const isUp = isLocalUp();
	return {
		isUp: isUp || isNatural,
		isNatural,
		narrator: cast ? narratorOf(cast, language) : ('woman' as const),
		/** Whether lessons can be spoken. If not, pages do not mention it. */
		canTalk: canHear(natural),
		tag: natural && isNatural ? tagOf(natural, userId) : TAG,
		/** What they have not been told yet. */
		problem: natural && natural.quality !== 'off' && !natural.isTold ? natural.problem : null
	};
}
