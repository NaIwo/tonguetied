// The part about pronunciation of the page with the voices.
import { fail, type RequestEvent } from '@sveltejs/kit';
import {
	isAzureRegion,
	isPronunciationLimit,
	JUDGES,
	PRONUNCIATION_LIMIT_MAX
} from '#lib/pronunciation.ts';
import { AzureError, isAzureKey } from '#lib/server/ear/azure.ts';
import {
	connectAzure,
	getPronunciation,
	listenedThisMonth,
	local,
	removeAzure,
	setPronunciation
} from '#lib/server/ear/judge.ts';
import { keyLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { readForm } from '#lib/server/request.ts';
import { canKeepSecrets } from '#lib/server/secrets.ts';
import { requireUser } from '#lib/server/user.ts';
import { field } from '#lib/validation.ts';

/** What the page may know. Never the key. */
export async function describePronunciation(userId: string) {
	const [settings, seconds, hasLocal] = await Promise.all([
		getPronunciation(userId),
		listenedThisMonth(userId),
		local?.isReady() ?? false
	]);
	const { judge, azure, monthLimit, problem } = settings;
	return {
		...{ judge, monthLimit, problem, hasLocal },
		azure: azure && { region: azure.region, isLost: !azure.key },
		minutes: Math.ceil(seconds / 60)
	};
}

const KEY_ERRORS: Partial<Record<AzureError['failure'], string>> = {
	key: 'Azure does not know this key in this region.',
	down: 'Azure does not answer. Try again later.'
};

export const pronunciationActions = {
	judge: async ({ request, locals }: RequestEvent) => {
		const { id } = requireUser(locals);
		const data = await readForm(request);
		const judge = JUDGES.find((one) => one === field(data, 'judge'));
		const { azure, hasLocal } = await describePronunciation(id);
		const isThere = judge === 'off' || (judge === 'azure' ? azure && !azure.isLost : hasLocal);
		if (!judge || !isThere) return fail(400, { judgeError: 'Pick one from the list.' });
		const monthLimit = data.has('minutes') ? Number(field(data, 'minutes') || NaN) : undefined;
		if (monthLimit !== undefined && !isPronunciationLimit(monthLimit))
			return fail(400, { minutesError: `Enter a whole number from 1 to ${PRONUNCIATION_LIMIT_MAX}.` });
		await setPronunciation(id, { judge, monthLimit });
		return monthLimit === undefined ? { judgeSaved: true } : { minutesSaved: true };
	},

	connectAzure: async ({ request, locals }: RequestEvent) => {
		const { id } = requireUser(locals);
		const data = await readForm(request);
		const key = field(data, 'azureKey').trim();
		const region = field(data, 'region');
		if (!isAzureRegion(region)) return fail(400, { azureError: 'Pick a region.', region });
		if (!key) return fail(400, { azureError: 'Paste a key.', region });
		if (!isAzureKey(key)) return fail(400, { azureError: KEY_ERRORS.key, region });
		if (!keyLimit.hit(id)) return fail(429, { azureError: TOO_MANY_REQUESTS, region });
		if (!canKeepSecrets())
			return fail(500, { azureError: 'This server cannot keep a key safe. Set a TONGUETIED_SECRET of at least 32 characters.', region });
		try {
			await connectAzure(id, { key, region });
		} catch (error) {
			if (!(error instanceof AzureError)) throw error;
			console.error(error.message);
			return fail(400, { azureError: KEY_ERRORS[error.failure] ?? 'Azure refuses this key.', region });
		}
		return { azureConnected: true };
	},

	removeAzure: async ({ locals }: RequestEvent) => {
		await removeAzure(requireUser(locals).id);
	}
};
