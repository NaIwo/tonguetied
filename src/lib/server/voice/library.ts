// Voices that others have put into the library of ElevenLabs, for somebody whose account has none that speaks
// their language at home. They hear one first, and only what they choose is added to their account.
import type { Voice } from '../../listening.ts';
import type { Cast } from '../../natural.ts';
import { addVoice, isElevenLabs, listLibrary, type LibraryVoice } from '../elevenlabs.ts';
import { Memory } from '../memory.ts';
import { fetchSound } from '../web/fetch.ts';
import { GENDERS, read } from './cast.ts';
import { getAccount, getNatural, joinAccount, setNatural, type Natural } from './natural.ts';
import { asSound } from './sound.ts';

export const LIBRARY_SHOWN = 6;
const KEPT = 30 * 60_000;
const lists = new Memory<LibraryVoice[]>();
/** What somebody has been shown. Nothing else can be heard or added. */
const shown = new Memory<LibraryVoice>();

/** The most used ones that are not in their account. Throws an ElevenLabsError when they cannot be had. */
export async function offerVoices(userId: string, natural: Natural, language: string, role: Voice) {
	if (!natural.key) return [];
	const gender = GENDERS[role] === 'male' ? 'male' : 'female';
	const name = `${userId}:${language}:${gender}`;
	const all = lists.get(name) ?? (await listLibrary(natural.key, { language, gender }));
	lists.set(name, all, KEPT);
	const account = await getAccount(userId, natural);
	const offered = all
		.filter(({ id }) => !account?.voices.some((one) => one.id === id))
		// A learner would pick up how one region speaks.
		.toSorted((a, b) => Number(a.isRegional) - Number(b.isRegional))
		.slice(0, LIBRARY_SHOWN);
	for (const voice of offered) shown.set(`${userId}:${voice.id}`, voice, KEPT);
	return offered;
}

/** Samples that were just heard, as players fetch them in several parts. */
const SAMPLES = 20;
const samples = new Map<string, Promise<Buffer>>();

/** How a voice sounds that they have been shown, or null. Comes from here, so that nobody else learns who listens. */
export function sampleOf(userId: string, id: string): Promise<Buffer> | null {
	const voice = shown.get(`${userId}:${id}`);
	if (!voice) return null;
	const address = voice.preview.href;
	const kept = samples.get(address);
	if (kept) return kept;
	const sample = fetchSound(voice.preview, isElevenLabs).then(asSound);
	samples.set(address, sample);
	sample.catch(() => samples.delete(address));
	for (const oldest of samples.keys()) if (samples.size > SAMPLES) samples.delete(oldest);
	return sample;
}

/** Adds one to their account, and has it read from now on. False if it was not among those they were shown. */
export async function takeVoice(userId: string, language: string, role: Voice, id: string) {
	const voice = shown.get(`${userId}:${id}`);
	const natural = await getNatural(userId);
	if (!voice || !natural?.key || voice.language !== language || voice.gender !== GENDERS[role]) return false;
	const added = { ...voice, id: await addVoice(natural.key, voice) };
	const { name, gender } = voice;
	joinAccount(userId, { ...{ id: added.id, name, gender, language }, verified: [], isLeaving: false });
	lists.forget(`${userId}:`);
	const cast: Cast = { ...natural.casts[language], [role]: read(added) };
	await setNatural(userId, { language, cast });
	return true;
}
