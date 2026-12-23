// Who listens to how somebody says something: Azure with their own key, or nobody. Nobody does until
// they want it, and then pronunciation shows up in the app. A recording is judged and forgotten. Whatever people or a network do, there is always a judgement.
import { and, eq, gte, sql } from 'drizzle-orm';
import {
	PRONUNCIATION_LIMIT,
	SAID_MAX,
	type AzureRegion,
	type JudgeName,
	type Judgement,
	type PronunciationProblem
} from '../../pronunciation.ts';
import { db } from '../db.ts';
import { describeError } from '../log.ts';
import { apiKeys, pronunciation, purchases } from '../schema.ts';
import { seal, unseal } from '../secrets.ts';
import { add, DAY } from '../voice/costs.ts';
import { assess, AZURE_LANGUAGES, AzureError, tryAccount } from './azure.ts';
import { readRecording, type Recorded } from './recording.ts';
import { askAgain, NO_MIX_UPS, rivalsOf, type MixUps } from './rivals.ts';

type Asked = {
	language: string;
	text: string;
	recording: Recorded;
	/** What the words are mixed up with. Asked for as late as possible, as it may only just be found out. */
	mixUps?: (() => Promise<MixUps>) | undefined;
};

const PROVIDER = 'azure';
const placeOf = (userId: string) => ({ userId, purpose: PROVIDER });

export type Pronunciation = {
	judge: JudgeName;
	/** Null without a key for Azure. The key is null if it has to be entered again. */
	azure: { key: string | null; region: AzureRegion } | null;
	/** In minutes a month. */
	monthLimit: number;
	problem: PronunciationProblem | null;
};

const NOTHING: Pronunciation = { judge: 'off', azure: null, monthLimit: PRONUNCIATION_LIMIT, problem: null };

/** The key in it must not leave the server. */
export async function getPronunciation(userId: string): Promise<Pronunciation> {
	const [row] = await db
		.select({ settings: pronunciation, sealed: apiKeys.sealed })
		.from(pronunciation)
		.leftJoin(apiKeys, and(eq(apiKeys.userId, pronunciation.userId), eq(apiKeys.provider, PROVIDER)))
		.where(eq(pronunciation.userId, userId));
	if (!row) return NOTHING;
	const { judge, region, monthLimit, problem } = row.settings;
	const azure = row.sealed && region ? { key: unseal(row.sealed, placeOf(userId)), region } : null;
	return { judge, azure, monthLimit, problem };
}

/** Whether pronunciation is there at all for somebody. If not, pages do not mention it. */
export async function canJudge(userId: string, language: string) {
	const { judge, azure, problem } = await getPronunciation(userId);
	return judge === 'azure' && Boolean(azure?.key) && problem !== 'key' && AZURE_LANGUAGES.includes(language);
}

const change = (userId: string, settings: Partial<typeof pronunciation.$inferInsert>) =>
	db
		.insert(pronunciation)
		.values({ userId, ...settings })
		.onConflictDoUpdate({ target: pronunciation.userId, set: settings });

export async function setPronunciation(userId: string, settings: { judge: JudgeName; monthLimit?: number }) {
	await change(userId, settings);
	resting.delete(userId);
}

/** Keeps a key if it works, and has Azure judge from now on. Throws an AzureError if it does not. */
export async function connectAzure(userId: string, { key, region }: { key: string; region: AzureRegion }) {
	await tryAccount({ key, region });
	const sealed = seal(key, placeOf(userId));
	const createdAt = new Date();
	const settings = { judge: 'azure' as const, region, problem: null };
	await db.transaction(async (tx) => {
		await tx
			.insert(apiKeys)
			.values({ userId, provider: PROVIDER, sealed, createdAt })
			.onConflictDoUpdate({ target: [apiKeys.userId, apiKeys.provider], set: { sealed, createdAt } });
		await tx
			.insert(pronunciation)
			.values({ userId, ...settings })
			.onConflictDoUpdate({ target: pronunciation.userId, set: settings });
	});
	resting.delete(userId);
}

export async function removeAzure(userId: string) {
	await db.transaction(async (tx) => {
		await tx.delete(apiKeys).where(and(eq(apiKeys.userId, userId), eq(apiKeys.provider, PROVIDER)));
		await tx
			.update(pronunciation)
			.set({ problem: null, judge: sql`case when ${pronunciation.judge} = 'azure' then 'off' else ${pronunciation.judge} end` })
			.where(eq(pronunciation.userId, userId));
	});
	resting.delete(userId);
}

type Database = Pick<typeof db, 'select' | 'insert'>;

/** What Azure has listened to since the first of the month, in seconds. */
export async function listenedThisMonth(userId: string, database: Database = db) {
	const [row] = await database
		.select({ seconds: sql`coalesce(sum(${purchases.seconds}), 0)`.mapWith(Number) })
		.from(purchases)
		.where(
			and(
				eq(purchases.userId, userId),
				eq(purchases.purpose, 'pronunciation'),
				gte(purchases.day, sql`date_trunc('month', ${DAY})`)
			)
		);
	return row?.seconds ?? 0;
}

const purchaseOf = (seconds: number) =>
	({ purpose: 'pronunciation', model: PROVIDER, seconds: Math.ceil(seconds) }) as const;

/** Counts a recording before it is sent, so that a lot at the same time cannot go over the limit. */
const reserve = (userId: string, seconds: number) =>
	db.transaction(async (tx) => {
		const [settings] = await tx
			.select({ limit: pronunciation.monthLimit })
			.from(pronunciation)
			.where(eq(pronunciation.userId, userId))
			.for('update');
		const purchase = purchaseOf(seconds);
		const after = (await listenedThisMonth(userId, tx)) + purchase.seconds;
		if (!settings || after > settings.limit * 60) return false;
		await add(tx, userId, purchase, 1);
		return true;
	});

const MINUTE = 60_000;
/** How long nothing is sent after it did not work, so that nobody waits in vain again and again. */
const RESTS = { quota: 60 * MINUTE, down: MINUTE / 2 };
const resting = new Map<string, { until: number; why: 'limit' | 'down' }>();

const note = (userId: string, problem: PronunciationProblem | null) =>
	db
		.update(pronunciation)
		.set({ problem })
		.where(and(eq(pronunciation.userId, userId), sql`${pronunciation.problem} is distinct from ${problem}`));

async function askAzure(userId: string, { azure, problem }: Pronunciation, asked: Asked): Promise<Judgement> {
	if (!azure?.key || problem === 'key') return { kind: 'unheard', why: 'key' };
	const rest = resting.get(userId);
	if (rest && rest.until > Date.now()) return { kind: 'unheard', why: rest.why };
	resting.delete(userId);
	const { seconds } = asked.recording;
	if (!(await reserve(userId, seconds))) return { kind: 'unheard', why: 'limit' };
	const account = { key: azure.key, region: azure.region };
	/** Whatever happens then, what was heard first stands. */
	const listenAgain = async (text: string) => {
		if (!(await reserve(userId, seconds))) return null;
		try {
			return await assess(account, { ...asked, text });
		} catch (error) {
			if (!(error instanceof AzureError)) throw error;
			console.error(error.message);
			if (!error.mayBePaid) await add(db, userId, purchaseOf(seconds), -1);
			return null;
		}
	};
	try {
		const judgement = await assess(account, asked);
		if (problem) await note(userId, null);
		if (judgement.kind !== 'heard') return judgement;
		const mixUps = (await asked.mixUps?.()) ?? NO_MIX_UPS;
		const rivals = rivalsOf(asked.language, asked.text, judgement.words, mixUps);
		return { kind: 'heard', words: await askAgain(judgement.words, rivals, listenAgain) };
	} catch (error) {
		if (!(error instanceof AzureError)) throw error;
		console.error(error.message);
		const { failure, mayBePaid } = error;
		if (!mayBePaid) await add(db, userId, purchaseOf(seconds), -1);
		if (failure === 'key' || failure === 'quota') await note(userId, failure);
		const why = failure === 'quota' ? 'limit' : failure;
		if (failure === 'quota' || failure === 'down')
			resting.set(userId, { until: Date.now() + RESTS[failure], why: why as 'limit' | 'down' });
		return { kind: 'unheard', why };
	}
}

/** Listens to a recording, as `recorder.ts` makes them, of somebody saying a text. */
export async function judge(
	userId: string,
	{ recording: bytes, ...said }: Omit<Asked, 'recording'> & { recording: Uint8Array }
): Promise<Judgement> {
	const recording = readRecording(bytes);
	if (recording === 'short' || recording === 'quiet') return { kind: 'unheard', why: recording };
	if (!recording || said.text.length > SAID_MAX || !/\p{L}/u.test(said.text)) return { kind: 'unheard', why: 'other' };
	try {
		const settings = await getPronunciation(userId);
		if (settings.judge === 'azure' && AZURE_LANGUAGES.includes(said.language))
			return await askAzure(userId, settings, { ...said, recording });
	} catch (error) {
		console.error(`Pronunciation: ${describeError(error)}`);
	}
	return { kind: 'unheard', why: 'down' };
}
