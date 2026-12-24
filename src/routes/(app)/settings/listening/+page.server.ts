import { fail } from '@sveltejs/kit';
import { VOICES } from '#lib/listening.ts';
import { isLimit, LIMIT_MAX, QUALITIES, type Cast } from '#lib/natural.ts';
import { ElevenLabsError, isKey, type AccountVoice } from '#lib/server/elevenlabs.ts';
import { keyLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { readForm } from '#lib/server/request.ts';
import { canKeepSecrets } from '#lib/server/secrets.ts';
import { requireLearner, requireUser } from '#lib/server/user.ts';
import { getListeningSpeed, setListeningSpeed } from '#lib/server/users.ts';
import { byLanguage, castFor, hasAccent, isNative } from '#lib/server/voice/cast.ts';
import { spentThisMonth } from '#lib/server/voice/costs.ts';
import { costOfAnHour } from '#lib/server/voice/hearing.ts';
import {
	getAccount,
	getNatural,
	log,
	markTold,
	removeKey,
	saveKey,
	setNatural
} from '#lib/server/voice/natural.ts';
import { isSpeed } from '#lib/speech.ts';
import { field } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';
import { describePronunciation, pronunciationActions } from './pronunciation.ts';

/** Suggests somebody else for those whose voice has gone from the account. */
function stillThere(cast: Cast, voices: AccountVoice[], language: string): Cast {
	const suggested = castFor(voices, language, cast);
	return Object.fromEntries(VOICES.flatMap((role) => (cast[role] && suggested[role] ? [[role, suggested[role]]] : [])));
}

/** What the page may know. Never the key. */
async function describe(userId: string, language: string) {
	const natural = await getNatural(userId);
	if (!natural) return null;
	const { quality, monthLimit, problem, casts, key } = natural;
	const [account, spent] = await Promise.all([getAccount(userId, natural), spentThisMonth(userId)]);
	const voices = account && byLanguage(account.voices, language);
	return {
		...{ quality, monthLimit, problem, spent, hour: costOfAnHour(natural) },
		isLost: !key,
		cast: account ? stillThere(casts[language] ?? {}, account.voices, language) : (casts[language] ?? {}),
		/** Null when ElevenLabs does not answer. */
		voices: voices?.map((one) => ({
			...{ id: one.id, name: one.name, gender: one.gender },
			isNative: isNative(one, language),
			hasAccent: hasAccent(one, language)
		})) ?? null,
		balance: account?.balance ?? null
	};
}

export const load: PageServerLoad = async ({ locals }) => {
	const { userId, learning } = await requireLearner(locals);
	const [speed, natural, pronunciation] = await Promise.all([
		getListeningSpeed(userId),
		describe(userId, learning.code),
		describePronunciation(userId)
	]);
	return { speed, learning, natural, pronunciation };
};

const KEY_ERRORS: Partial<Record<ElevenLabsError['failure'], string>> = {
	key: 'ElevenLabs does not know this key.',
	permission: 'This key lacks the permission “Voices”.',
	unreachable: 'ElevenLabs does not answer. Try again later.'
};

export const actions: Actions = {
	...pronunciationActions,
	speed: async ({ request, locals }) => {
		const speed = Number(field(await readForm(request), 'speed'));
		if (!isSpeed(speed)) return fail(400, { speedError: 'Pick one from the list.' });
		await setListeningSpeed(requireUser(locals).id, speed);
		return { speedSaved: true };
	},

	voices: async ({ request, locals }) => {
		const { userId, learning } = await requireLearner(locals);
		const data = await readForm(request);
		const natural = await getNatural(userId);
		// The key may have been removed on another device.
		if (!natural) return;
		const quality = QUALITIES.find((one) => one === field(data, 'quality'));
		if (!quality) return fail(400, { voicesError: 'Pick one from the list.' });

		let cast: Cast | null = null;
		if (data.has(VOICES[0])) {
			const account = await getAccount(userId, natural);
			cast = {};
			for (const role of VOICES) {
				const id = field(data, role);
				if (!id) continue;
				// If they cannot be asked now, only what was there before is known to exist.
				const before = natural.casts[learning.code]?.[role];
				const voice = account?.voices.find((one) => one.id === id) ?? (before?.id === id ? before : null);
				if (!voice) return fail(400, { voicesError: 'This voice is no longer there. Pick another one.' });
				const own = (voice.language || (before?.id === id && before.language) || '').split('-')[0]!;
				// None with an accent is ever suggested, so this is what they want.
				cast[role] = { id, name: voice.name, language: own, ...(hasAccent(voice, learning.code) && { picked: true }) };
			}
		}
		await setNatural(userId, {
			quality: quality === natural.quality ? undefined : quality,
			language: learning.code,
			cast
		});
		return { voicesSaved: true };
	},

	limit: async ({ request, locals }) => {
		const { userId, learning } = await requireLearner(locals);
		const monthLimit = Number(field(await readForm(request), 'limit') || NaN);
		if (!isLimit(monthLimit)) return fail(400, { limitError: `Enter a whole number from 1 to ${LIMIT_MAX}.` });
		await setNatural(userId, { monthLimit, language: learning.code });
		return { saved: true };
	},

	connect: async ({ request, locals }) => {
		const { userId, learning } = await requireLearner(locals);
		const key = field(await readForm(request), 'key').trim();
		if (!key) return fail(400, { keyError: 'Paste a key.' });
		if (!isKey(key)) return fail(400, { keyError: KEY_ERRORS.key });
		if (!keyLimit.hit(userId)) return fail(429, { keyError: TOO_MANY_REQUESTS });
		if (!canKeepSecrets())
			return fail(500, { keyError: 'This server cannot keep a key safe. Set a TONGUETIED_SECRET of at least 32 characters.' });
		try {
			await saveKey(userId, key, learning.code);
		} catch (error) {
			if (!(error instanceof ElevenLabsError)) throw error;
			log(error);
			return fail(400, { keyError: KEY_ERRORS[error.failure] ?? 'ElevenLabs refuses this key.' });
		}
		return { connected: true };
	},

	remove: async ({ locals }) => {
		await removeKey(requireUser(locals).id);
	},

	/** They have read what went wrong. */
	told: async ({ locals }) => {
		await markTold(requireUser(locals).id);
	}
};
