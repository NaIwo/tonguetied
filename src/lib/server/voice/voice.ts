// Has lines read aloud: by the voices of ElevenLabs for people who have entered a key, otherwise by
// the ones on this computer. The app works without either: then a browser reads, or nobody.
import { createHash } from 'node:crypto';
import { speakable, SPOKEN_LANGUAGES, type Spoken } from '../../speech.ts';
import { voiceLimit } from '../limits.ts';
import { describeError } from '../log.ts';
import { SoundCache, type Kept } from './cache.ts';
import { Flow } from './flow.ts';
import { hasLocalVoice, isInTheMaking, isLocalUp, isWorthAsking, readLater, readNow } from './local.ts';
import { narratorOf } from './cast.ts';
import { buy, canHear, getNatural, isLate, learnLanguages, modelOf, offerFor, tagOf } from './natural.ts';

/** Change it with anything in `voice/` that changes how a line sounds. */
const MODEL = 'supertonic-3-int8/4';
/** Nobody waits longer for a tap to be answered. The sound is still finished and kept. */
const PATIENCE = 20_000;

/** Part of the address, so that no browser goes on playing what it kept of other voices. */
const TAG = createHash('sha256').update(MODEL).digest('hex').slice(0, 8);

const sounds = new SoundCache();

const keyOf = ({ text, language, voice = 'woman' }: Spoken) =>
	createHash('sha256').update(JSON.stringify([MODEL, language, voice, text])).digest('hex');

/** What somebody has paid for goes with their account. */
const keeper = (key: string, userId?: string) => (kept: Kept) =>
	sounds
		.write(key, kept, userId)
		.catch((error) => console.error(`Sounds cannot be kept: ${describeError(error)}`));

/** `busy` when this person has asked for too much, `silent` when nobody can read it now. */
export type Unheard = 'busy' | 'silent';
export type Sound = Kept & {
	/** The same key is always the same sound. */
	key: string;
	/** This computer reads for ElevenLabs. The next time it may be different. */
	isStandIn: boolean;
};
/** One that is not all there yet. */
export type Coming = { key: string; flow: Flow };

/**
 * The sound of a line somebody waits for, as an MP3. The text has to be `speakable`. Nothing new is
 * paid for unless `mayBuy`.
 */
export async function soundOf(userId: string, line: Spoken, mayBuy = true): Promise<Sound | Unheard> {
	const heard = await listenTo(userId, line, mayBuy);
	if (typeof heard === 'string' || !('flow' in heard)) return heard;
	const { key, flow } = heard;
	return flow.whole.then(
		(sound) => ({ sound, words: null, key, isStandIn: false }),
		() => soundOf(userId, line, false)
	);
}

/** The same for those who can begin before all of it is there, as some lines are live. */
export async function listenTo(userId: string, line: Spoken, mayBuy = true): Promise<Sound | Coming | Unheard> {
	// Before anything else, as this is the order they have tapped in.
	const tappedAt = performance.now();
	const offer = await offerFor(userId, line);
	let isCounted = false;
	const key = keyOf(line);
	// Players fetch a sound in several parts, and must not be given the rest of another one.
	const goesOn = offer && offer !== 'unknown' && isLate(offer) && (await sounds.has(key));
	if (offer && offer !== 'unknown' && !goesOn) {
		const kept = await sounds.read(offer.key);
		if (kept) return { ...kept, key: offer.key, isStandIn: false };
		if (mayBuy) {
			if (!voiceLimit.hit(userId)) return 'busy';
			isCounted = true;
			const bought = await buy(offer, {
				read: () => sounds.read(offer.key),
				keep: keeper(offer.key, userId)
			});
			if (bought instanceof Flow) return { key: offer.key, flow: bought };
			if (bought) return { ...bought, key: offer.key, isStandIn: false };
		}
	}
	// They want to know how one voice sounds, and not another one.
	if (line.as || !SPOKEN_LANGUAGES.includes(line.language)) return 'silent';

	const heard = (kept: Kept): Sound => ({ ...kept, key, isStandIn: offer !== null });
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
		/** Whether lessons can be spoken. */
		canTalk: canHear(natural),
		tag: natural && isNatural ? tagOf(natural, userId) : TAG,
		/** What they have not been told yet. */
		problem: natural && natural.quality !== 'off' && !natural.isTold ? natural.problem : null
	};
}
