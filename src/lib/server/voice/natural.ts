// The voices of ElevenLabs, for people with a key of their own, who alone pay for them. Whatever goes
// wrong here, this computer reads instead, see voice.ts.
import { createHash } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { and, eq, sql } from 'drizzle-orm';
import type { Voice } from '../../listening.ts';
import type { Cast, Problem, Purpose, Quality } from '../../natural.ts';
import type { Spoken } from '../../speech.ts';
import { wordsIn } from '../../timing.ts';
import { db } from '../db.ts';
import {
	ElevenLabsError,
	getBalance,
	listVoices,
	speak,
	speakWithTimes,
	type AccountVoice,
	type Balance,
	type Timed
} from '../elevenlabs.ts';
import { describeError } from '../log.ts';
import { Memory } from '../memory.ts';
import { apiKeys, naturalVoices } from '../schema.ts';
import { isStamp, seal, stampOf, unseal } from '../secrets.ts';
import type { Kept } from './cache.ts';
import { castFor, withoutAccents } from './cast.ts';
import { giveBack, reserve } from './costs.ts';
import { Flow } from './flow.ts';
import { asSound, isMp3 } from './sound.ts';

const PROVIDER = 'elevenlabs';
/** Both can be told the language, without which a lone word is read as if it were English. */
const MODELS: Record<Exclude<Quality, 'off'>, string> = {
	best: 'eleven_v4',
	cheap: 'eleven_v4_turbo'
};
/** Its first sound comes ten times as fast, and in a conversation that matters more than anything else. */
const LIVE = MODELS.cheap;
/** Others would read "[surprised]" out. */
const TAKES_TONES = new Set(['eleven_v4', 'eleven_v4_turbo']);

export type Natural = Omit<typeof naturalVoices.$inferSelect, 'userId'> & {
	/** Null if it has to be entered again, as it cannot be read any more. */
	key: string | null;
	since: Date;
	/** Who had a voice with an accent that nobody has picked, by language. It is not in `casts`. */
	lost: Record<string, Voice[]>;
};

const rolesOf = (cast: Cast) => Object.keys(cast) as Voice[];

const placeOf = (userId: string) => ({ userId, purpose: PROVIDER });

/** Null for those without a key. The key itself must not leave the server. */
export async function getNatural(userId: string): Promise<Natural | null> {
	const [row] = await db
		.select({ sealed: apiKeys.sealed, since: apiKeys.createdAt, settings: naturalVoices })
		.from(apiKeys)
		.innerJoin(naturalVoices, eq(naturalVoices.userId, apiKeys.userId))
		.where(and(eq(apiKeys.userId, userId), eq(apiKeys.provider, PROVIDER)));
	if (!row) return null;
	const { userId: _, ...settings } = row.settings;
	const all = Object.entries(settings.casts);
	const casts = Object.fromEntries(all.map(([language, cast]) => [language, withoutAccents(cast, language)]));
	const lost = Object.fromEntries(
		all.map(([language, cast]) => [language, rolesOf(cast).filter((role) => !casts[language]?.[role])])
	);
	return { ...settings, casts, lost, since: row.since, key: unseal(row.sealed, placeOf(userId)) };
}

/** These stay until something about the key has changed. */
const isLasting = (problem: Problem | null) => problem === 'key' || problem === 'permission';

/** The model to read with, or null if this computer is to read. */
export const modelOf = ({ key, quality, problem }: Natural) =>
	key && quality !== 'off' && !isLasting(problem) ? MODELS[quality] : null;
/** The same for a conversation. */
export const liveModelOf = (natural: Natural) => modelOf(natural) && LIVE;

/** Whether the voice they have can act, so that it is worth writing down how something is said. */
export async function takesTones(userId: string) {
	const natural = await getNatural(userId);
	return natural !== null && TAKES_TONES.has(modelOf(natural) ?? '');
}

/** With the tone as ElevenLabs wants it: in brackets, right before the words it is for. */
function withTone(text: string, tone: string, at = 0) {
	const [before, after] = [text.slice(0, at).trimEnd(), text.slice(at).trimStart()];
	return `${before}${before && ' '}[${tone}] ${after}`;
}

const TONE = /\[[^\]]*\] ?/g;

/** Whether what they say can be written down, whoever reads aloud. */
export const canHear = (natural: Natural | null) => Boolean(natural?.key && natural.problem !== 'key');

/** Other voices must not have the address of these, as browsers keep sounds for long. */
export function tagOf(natural: Natural, userId: string) {
	const voices = createHash('sha256').update(JSON.stringify([modelOf(natural), natural.casts])).digest('hex');
	return `${voices.slice(0, 8)}.${stampOf(placeOf(userId))}`;
}

/** Whether a tag comes from a page of theirs, even if they have chosen other voices since. */
export const isOwnTag = (tag: string, userId: string) => isStamp(tag.split('.')[1] ?? '', placeOf(userId));

/** What ElevenLabs says is no mistake of the app, so where it came up does not matter. */
export const log = (error: unknown) =>
	console.error(error instanceof ElevenLabsError ? error.message : describeError(error));

const SECOND = 1000;
/** For so long nothing is asked for after it did not work, or every tap would wait in vain. */
const RESTS: Partial<Record<ElevenLabsError['failure'], number>> = {
	credits: 10 * 60 * SECOND,
	unreachable: 60 * SECOND,
	busy: 5 * SECOND
};
/** A line that did not come in time stays with this computer: players fetch it in several parts. */
const LINE_RESTS = 30 * SECOND;
const resting = new Memory<true>();
const accounts = new Memory<Account>();

function forget(userId: string) {
	resting.forget(userId);
	accounts.forget(userId);
}

/** Tells them the next time a page is loaded, but not twice about the same. */
export const note = (userId: string, problem: Problem, isTold = false) =>
	db
		.update(naturalVoices)
		.set({ problem, isTold })
		.where(and(eq(naturalVoices.userId, userId), sql`${naturalVoices.problem} is distinct from ${problem}`));

const PROBLEM_OF: Partial<Record<ElevenLabsError['failure'], Problem>> = {
	key: 'key',
	permission: 'permission',
	credits: 'credits',
	refused: 'refused'
};

export type Account = {
	voices: AccountVoice[];
	balance: Balance | null;
};

/** Looks into the account. Costs nothing. */
const lookAt = async (key: string): Promise<Account> => {
	const [voices, balance] = await Promise.all([listVoices(key), getBalance(key)]);
	return { voices, balance };
};

/** Null when ElevenLabs does not answer. */
export async function getAccount(userId: string, { key }: Natural): Promise<Account | null> {
	const known = accounts.get(userId);
	if (known) return known;
	if (!key) return null;
	try {
		const account = await lookAt(key);
		accounts.set(userId, account, 60 * SECOND);
		return account;
	} catch (error) {
		log(error);
		if (error instanceof ElevenLabsError) {
			resting.set(userId, true, RESTS[error.failure] ?? 60 * SECOND);
			if (error.failure === 'key') await note(userId, 'key');
		}
		return null;
	}
}

/** Keeps a key if it works, and finds voices for a language. Throws an ElevenLabsError if not. */
export async function saveKey(userId: string, key: string, language: string) {
	const account = await lookAt(key);
	const sealed = seal(key, placeOf(userId));
	await db.transaction(async (tx) => {
		const createdAt = new Date();
		await tx
			.insert(apiKeys)
			.values({ userId, provider: PROVIDER, sealed, createdAt })
			.onConflictDoUpdate({ target: [apiKeys.userId, apiKeys.provider], set: { sealed, createdAt } });
		const [before] = await tx.select().from(naturalVoices).where(eq(naturalVoices.userId, userId));
		// It may be another account, with other voices.
		const languages = new Set([...Object.keys(before?.casts ?? {}), language]);
		const casts: Record<string, Cast> = {};
		for (const one of languages) {
			const cast = castFor(account.voices, one, before?.casts[one]);
			if (Object.keys(cast).length) casts[one] = cast;
		}
		const quality = before && before.quality !== 'off' ? before.quality : 'best';
		const settings = { quality, casts, problem: null, isTold: true };
		await tx
			.insert(naturalVoices)
			.values({ userId, ...settings })
			.onConflictDoUpdate({ target: naturalVoices.userId, set: settings });
	});
	forget(userId);
	accounts.set(userId, account, 60 * SECOND);
}

export async function removeKey(userId: string) {
	await db.delete(apiKeys).where(and(eq(apiKeys.userId, userId), eq(apiKeys.provider, PROVIDER)));
	forget(userId);
}

export async function setNatural(
	userId: string,
	{ quality, monthLimit, language, cast }: { quality?: Quality; monthLimit?: number; language: string; cast?: Cast | null }
) {
	const { problem } = naturalVoices;
	const isOnlyCast = quality === undefined && monthLimit === undefined;
	await db
		.update(naturalVoices)
		.set({
			...{ quality, monthLimit },
			// Another voice does not bring back the credits, whose end may just have been noticed.
			...(isOnlyCast
				? { problem: sql`case when ${problem} in ('credits', 'limit') then ${problem} end` }
				: { problem: null, isTold: true }),
			...(cast && { casts: withCast(language, cast) })
		})
		.where(eq(naturalVoices.userId, userId));
	// It may work now. The account is still the same.
	resting.forget(userId);
}
const withCast = (language: string, cast: Cast) =>
	sql`${naturalVoices.casts} || jsonb_build_object(${language}::text, ${JSON.stringify(cast)}::jsonb)`;

export const markTold = (userId: string) =>
	db.update(naturalVoices).set({ isTold: true }).where(eq(naturalVoices.userId, userId));

/** For a language they have not had anything read in. */
async function findCast(userId: string, natural: Natural, language: string) {
	const account = resting.get(userId) ? null : await getAccount(userId, natural);
	// There may be some later.
	if (!account?.voices.length) return null;
	const cast = castFor(account.voices, language);
	await db
		.update(naturalVoices)
		.set({ casts: withCast(language, cast) })
		.where(eq(naturalVoices.userId, userId));
	return cast;
}

/** What they have just added to their account, which its list may not have yet. */
export function joinAccount(userId: string, voice: AccountVoice) {
	const account = accounts.get(userId);
	if (account) accounts.set(userId, { ...account, voices: [voice, ...account.voices] }, 60 * SECOND);
	resting.forget(userId);
}

/** How long a page waits for that, once. Until it is known, words may be read with an accent. */
const PAGE_WAITS = 2 * SECOND;

/**
 * The cast, also when it is from before the app knew whose language is whose. Who had somebody with an accent
 * gets another voice of the account, if there is one.
 */
export async function learnLanguages(userId: string, natural: Natural, language: string): Promise<Cast> {
	const cast = natural.casts[language] ?? {};
	const lost = natural.lost[language] ?? [];
	const isKnown = Object.values(cast).every((one) => one.language !== undefined);
	if ((isKnown && !lost.length) || resting.get(userId)) return cast;
	const learnt = getAccount(userId, natural)
		.then(async (account) => {
			if (!account) return cast;
			const all: Cast = Object.fromEntries(
				Object.entries(cast).map(([role, one]) => {
					const found = account.voices.find(({ id }) => id === one.id);
					return [role, { ...one, language: found?.language.split('-')[0] ?? '' }];
				})
			);
			const kept = withoutAccents(all, language);
			const empty = [...lost, ...rolesOf(all).filter((role) => !kept[role])];
			const known = { ...castFor(account.voices, language, kept, empty), ...kept };
			await db
				.update(naturalVoices)
				.set({ casts: withCast(language, known) })
				.where(eq(naturalVoices.userId, userId));
			return known;
		})
		.catch((error) => {
			log(error);
			return cast;
		});
	return Promise.race([learnt, wait(PAGE_WAITS, cast, { ref: false })]);
}

export type Offer = {
	userId: string;
	/** Of the sound. Of this person alone, or others could find out what they have had read. */
	key: string;
	/** Whether something is known to have gone wrong since the last time. */
	hadProblem: boolean;
	secret: string;
	speech: Parameters<typeof speak>[1];
	purpose: Purpose;
	/** It is to be heard while it is still being made. */
	isLive: boolean;
};

/**
 * What it takes to have a line read with their key. Buys nothing yet. Null if this computer is to
 * read, `unknown` if it only does so for now.
 */
export async function offerFor(
	userId: string,
	{ text: plain, language, voice = 'woman', as, by = language, purpose = 'reading', tone, toneAt, isLive = false }: Spoken
): Promise<Offer | 'unknown' | null> {
	const natural = await getNatural(userId);
	const model = natural && (isLive ? liveModelOf : modelOf)(natural);
	if (!natural?.key || !model) return null;
	const cast = natural.casts[by] ?? (await findCast(userId, natural, by));
	if (!cast && !as) return 'unknown';
	const id = as ?? cast?.[voice]?.id;
	if (!id) return null;
	if (as && !(await getAccount(userId, natural))?.voices.some((one) => one.id === as)) return 'unknown';
	// The key is made of the same text, so another tone is another sound, and none at all what it always was.
	const text = tone && TAKES_TONES.has(model) ? withTone(plain, tone, toneAt) : plain;
	const parts = [PROVIDER, userId, model, language, id, text];
	const key = createHash('sha256').update(JSON.stringify(parts)).digest('hex');
	const speech = { text, language, voice: id, model };
	return { userId, key, hadProblem: natural.problem !== null, secret: natural.key, speech, purpose, isLive };
}

const buying = new Map<string, Promise<Kept | Flow | null>>();
/** Nobody waits longer. What was asked for is still kept once it is there, as it has been paid for. */
const PATIENCE = 12 * SECOND;

/** Where bought sounds are kept. */
export type Shelf = { read: () => Promise<Kept | null>; keep: (kept: Kept) => Promise<unknown> };

const nameOf = ({ userId, key }: Offer) => `${userId}:${key}`;
/** Whether this computer has just read the line in its place, and goes on doing so for a moment. */
export const isLate = (offer: Offer) => Boolean(resting.get(nameOf(offer)));

/** Null when it cannot be had now. What is live comes as a flow, unless it is there already. */
export async function buy(offer: Offer, { read, keep }: Shelf): Promise<Kept | Flow | null> {
	const { userId } = offer;
	const name = nameOf(offer);
	if (isLate(offer)) return null;
	if (resting.get(userId) || resting.get(`${userId}:${offer.speech.voice}`)) {
		resting.set(name, true, LINE_RESTS);
		return null;
	}
	let purchase = buying.get(name);
	if (!purchase) {
		// It may have been bought since they looked, by another tap that was a little earlier.
		const forget = () => buying.delete(name);
		purchase = read().then<Kept | Flow | null>(
			(kept) => kept ?? (offer.isLive ? payLive(offer, keep, forget) : pay(offer, keep))
		);
		buying.set(name, purchase);
		// A flow is there for others until it is kept.
		void purchase.then((bought) => bought instanceof Flow || forget(), forget);
	}
	let timer: ReturnType<typeof setTimeout> | undefined;
	const late = new Promise<null>((resolve) => {
		timer = setTimeout(resolve, PATIENCE, null);
	});
	const sound = await Promise.race([purchase, late]).finally(() => clearTimeout(timer));
	if (!sound && !resting.get(name)) resting.set(name, true, LINE_RESTS);
	return sound;
}

/** Models that have refused to say when they say what, until the app starts anew. */
const untimed = new Set<string>();
/** Has a text read, and is told when its words begin if the model can tell. */
async function read(secret: string, speech: Offer['speech']): Promise<Kept> {
	const readPlainly = async () => ({
		sound: asSound(Buffer.concat(await Array.fromAsync(await speak(secret, speech)))),
		words: null
	});
	if (untimed.has(speech.model)) return readPlainly();
	try {
		const timed = await speakWithTimes(secret, speech);
		return { sound: asSound(timed.sound), words: startsOf(speech.text, timed) };
	} catch (error) {
		// Only when nothing was wrong but the question, and nothing has been done for it.
		if (!(error instanceof ElevenLabsError) || error.failure !== 'failed' || error.mayBePaid) throw error;
		const kept = await readPlainly();
		untimed.add(speech.model);
		return kept;
	}
}

/** When the words of a line begin, without the tone. Null if something else has been read. */
export function startsOf(text: string, { characters, starts }: Omit<Timed, 'sound'>) {
	const said = characters.join('').replace(TONE, (tone) => ' '.repeat(tone.length));
	/** Where each character begins in it, as some are longer than one. */
	const places: number[] = [];
	for (const [index, character] of characters.entries()) places.push(...Array(character.length).fill(index));
	const plain = text.replace(TONE, '');
	let from = 0;
	const words: number[] = [];
	for (const word of wordsIn(plain)) {
		const at = said.indexOf(plain.slice(word.from, word.to), from);
		if (at < 0) return null;
		from = at + word.to - word.from;
		words.push(starts[places[at] ?? 0] ?? 0);
	}
	return words.length ? words : null;
}

type Keep = Shelf['keep'];

async function pay(offer: Offer, keep: Keep) {
	if (!(await canPay(offer))) return null;
	try {
		const sound = await read(offer.secret, offer.speech);
		// It is paid for, so they hear it even if it cannot be kept.
		await keep(sound).catch(log);
		await noteSuccess(offer);
		return sound;
	} catch (error) {
		return noteFailure(offer, error);
	}
}

/** Pays for something that is heard while it comes. `onend` is called once it is kept. */
async function payLive(offer: Offer, keep: Keep, onend: () => void) {
	if (!(await canPay(offer))) return null;
	try {
		const flow = await Flow.of(await speak(offer.secret, offer.speech), isMp3);
		void flow.whole
			.then(async (sound) => {
				await keep({ sound: asSound(sound), words: null }).catch(log);
				await noteSuccess(offer);
			})
			.catch((error) => noteFailure(offer, error))
			.finally(onend);
		return flow;
	} catch (error) {
		return noteFailure(offer, error);
	}
}

const purchaseOf = ({ speech, purpose }: Offer) => ({ purpose, model: speech.model, characters: speech.text.length });

async function canPay(offer: Offer) {
	try {
		if (await reserve(offer.userId, purchaseOf(offer))) return true;
		await note(offer.userId, 'limit');
	} catch (error) {
		// Better not to buy anything than to lose count.
		log(error);
	}
	return false;
}

const noteSuccess = async ({ userId, hadProblem }: Offer) =>
	hadProblem && db.update(naturalVoices).set({ problem: null, isTold: true }).where(eq(naturalVoices.userId, userId));

async function noteFailure(offer: Offer, error: unknown) {
	const { userId, speech } = offer;
	log(error);
	if (!(error instanceof ElevenLabsError)) {
		// Paid for, and nothing to hear. It would be the same again.
		resting.set(nameOf(offer), true, 60 * 60 * SECOND);
		return null;
	}
	const { failure, mayBePaid } = error;
	const rest = RESTS[failure];
	if (rest) resting.set(userId, true, rest);
	if (failure === 'refused') resting.set(`${userId}:${speech.voice}`, true, 10 * 60 * SECOND);
	const problem = PROBLEM_OF[failure];
	await Promise.all([!mayBePaid && giveBack(userId, purchaseOf(offer)), problem && note(userId, problem)]).catch((error) =>
		console.error(describeError(error))
	);
	return null;
}
