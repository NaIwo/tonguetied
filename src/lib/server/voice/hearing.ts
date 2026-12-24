// Writes down what somebody says, with their key for ElevenLabs. What was written down once is not
// paid for again when the same recording comes once more, as after a lost connection.
import { PROBLEMS } from '../../natural.ts';
import type { Recorded } from '../ear/recording.ts';
import { ElevenLabsError, hear } from '../elevenlabs.ts';
import { Memory } from '../memory.ts';
import { costOf, giveBack, reserve } from './costs.ts';
import { canHear, getNatural, liveModelOf, log, note, type Natural } from './natural.ts';

const MODEL = 'scribe_v3';
/** What an hour of talking takes, more or less: replies of 20 words, and most of what they say heard three times. */
const AN_HOUR = { characters: 18_000, seconds: 60 * 60 };
/** To ten cents, in millionths of a dollar. */
export function costOfAnHour(natural: Natural) {
	const { characters, seconds } = AN_HOUR;
	const model = liveModelOf(natural);
	const cost = costOf({ model: MODEL, seconds }) + (model ? costOf({ model, characters }) : 0);
	return Math.round(cost / 100_000) * 100_000;
}

/** How long somebody may take to send a recording again. */
const KEPT = 60 * 60_000;

/** Why there is nothing to read, in a sentence for people. */
export class NotHeard extends Error {
	/** There was nothing in the recording, so sending it again is of no use. */
	isEmpty: boolean;
	constructor(sentence: string, isEmpty = false) {
		super(sentence);
		this.isEmpty = isEmpty;
	}
}
export const nothingHeard = () => new NotHeard('Nothing was heard.', true);

const SENTENCES: Partial<Record<ElevenLabsError['failure'], string>> = {
	key: PROBLEMS.key,
	credits: PROBLEMS.credits,
	permission: 'Your ElevenLabs key lacks the permission “Speech to Text”.',
	busy: 'ElevenLabs is busy.'
};

/** What was said in a recording, by the names of the person and the recording, and how much of it it is. */
const written = new Memory<Promise<string>>();

/** Throws a NotHeard if there is nothing to read. */
export async function writeDown(
	userId: string,
	said: { takeId: string; part?: number; language: string; recording: Recorded }
): Promise<string> {
	const name = `${userId}:${said.takeId}:${said.part ?? 1}`;
	let text = written.get(name);
	if (!text) {
		text = pay(userId, said);
		written.set(name, text, KEPT);
		text.catch(() => written.forget(name));
	}
	const heard = await text;
	if (!/[\p{L}\p{N}]/u.test(heard)) throw nothingHeard();
	return heard;
}

async function pay(userId: string, { language, recording }: { language: string; recording: Recorded }) {
	const natural = await getNatural(userId);
	if (!natural) throw new NotHeard('Talking needs a key for ElevenLabs.');
	if (!natural.key) throw new NotHeard('Enter your ElevenLabs key again.');
	if (!canHear(natural)) throw new NotHeard(PROBLEMS.key);
	const purchase = { purpose: 'hearing', model: MODEL, seconds: Math.ceil(recording.seconds) } as const;
	if (!(await reserve(userId, purchase))) throw new NotHeard(PROBLEMS.limit);
	try {
		const audio = new Blob([recording.wav], { type: 'audio/wav' });
		return (await hear(natural.key, { audio, language, model: MODEL })).text;
	} catch (error) {
		if (!(error instanceof ElevenLabsError)) throw error;
		log(error);
		const { failure, mayBePaid } = error;
		if (!mayBePaid) await giveBack(userId, purchase);
		// It concerns the voices, too, and they learn it right now.
		if (failure === 'key' || failure === 'credits') await note(userId, failure, true);
		throw new NotHeard(SENTENCES[failure] ?? 'ElevenLabs does not answer.');
	}
}
