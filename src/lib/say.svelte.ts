// Saying something and finding out how it was. There is one sheet for it, whatever it is opened from.
import type { Judgement } from './pronunciation.ts';
import type { Spoken } from './speech.ts';

export type ToSay = {
	text: string;
	language: string;
	/** What it means, and in which language. */
	meaning?: { text: string; language: string };
	/** How it should sound, if it is somewhere already. */
	model?: Spoken;
};

class Say {
	open = $state.raw<ToSay | null>(null);
}
export const say = new Say();

async function post(address: string, fields: Record<string, string | string[] | Blob>) {
	const data = new FormData();
	for (const [name, value] of Object.entries(fields))
		for (const one of Array.isArray(value) ? value : [value]) data.append(name, one);
	const response = await fetch(address, { method: 'POST', body: data });
	if (!response.ok) throw new Error(`${address} answered ${response.status}`);
	return response;
}

/** They are about to say this, so whoever listens can find out what it is mixed up with. */
export const prepareTake = (text: string) => post('/pronunciation/soon', { text }).catch(() => {});

/** Whatever happens to the network, there is a judgement. */
export const judgeTake = (text: string, recording: Blob): Promise<Judgement> =>
	post('/pronunciation', { text, recording })
		.then((response) => response.json())
		.catch(() => ({ kind: 'unheard', why: 'down' }));

/** "I said it right." */
export const trust = (words: string[]) => post('/pronunciation/right', { word: words }).catch(() => {});

export const askTip = (word: string): Promise<{ tip?: string; error?: string }> =>
	post('/pronunciation/tip', { word })
		.then((response) => response.json())
		.catch(() => ({ error: 'There is no connection. Try again.' }));
