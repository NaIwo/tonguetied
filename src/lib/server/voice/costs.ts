// What people buy with their own keys, and the limit they have set. Counted at list prices, as only
// ElevenLabs knows what a plan makes of it.
import { and, eq, gte, ne, sql } from 'drizzle-orm';
import type { Purpose } from '../../natural.ts';
import { db } from '../db.ts';
import { naturalVoices, purchases } from '../schema.ts';

/** In millionths of a dollar. https://elevenlabs.io/pricing/api, December 2026. */
const PRICES: Record<string, { character?: number; second?: number }> = {
	eleven_v4: { character: 80 },
	eleven_v4_turbo: { character: 40 },
	/** Until December 2026, what "Half price" was. */
	eleven_flash_v2_5: { character: 40 },
	scribe_v3: { second: 200_000 / 3600 }
};
/** Something that is not in the list any more. */
const DEAREST = { character: 80, second: 200_000 / 3600 };

export type Purchase = { purpose: Purpose; model: string; characters?: number; seconds?: number };
type Amount = Pick<Purchase, 'model' | 'characters' | 'seconds'>;

export function costOf({ model, characters = 0, seconds = 0 }: Amount) {
	const { character = 0, second = 0 } = PRICES[model] ?? DEAREST;
	return characters * character + seconds * second;
}

type Database = Pick<typeof db, 'select' | 'insert'>;

export const DAY = sql`(now() at time zone 'utc')::date`;

/** With ElevenLabs since the first of the month, in millionths of a dollar. */
export async function spentThisMonth(userId: string, database: Database = db) {
	const sum = (column: typeof purchases.characters | typeof purchases.seconds) =>
		sql`sum(${column})`.mapWith(Number);
	const all = await database
		.select({ model: purchases.model, characters: sum(purchases.characters), seconds: sum(purchases.seconds) })
		.from(purchases)
		.where(and(eq(purchases.userId, userId), ne(purchases.purpose, 'pronunciation'), gte(purchases.day, sql`date_trunc('month', ${DAY})`)))
		.groupBy(purchases.model);
	return all.reduce((total, one) => total + costOf(one), 0);
}

/** Counts something bought, or takes it back. */
export async function add(database: Database, userId: string, purchase: Purchase, sign: 1 | -1) {
	const { purpose, model, characters = 0, seconds = 0 } = purchase;
	const [row] = await database
		.insert(purchases)
		.values({
			...{ userId, day: DAY, purpose, model },
			...{ calls: sign, characters: sign * characters, seconds: sign * seconds }
		})
		.onConflictDoUpdate({
			target: [purchases.userId, purchases.day, purchases.purpose, purchases.model],
			set: {
				calls: sql`${purchases.calls} + excluded.calls`,
				characters: sql`${purchases.characters} + excluded.characters`,
				seconds: sql`${purchases.seconds} + excluded.seconds`
			}
		})
		.returning({ day: purchases.day });
	return row?.day;
}

/**
 * Counts something before it is bought, so that a lot at the same time cannot go over the limit.
 * False when there is no room for it any more.
 */
export const reserve = (userId: string, purchase: Purchase) =>
	db.transaction(async (tx) => {
		const [settings] = await tx
			.select({ limit: naturalVoices.monthLimit })
			.from(naturalVoices)
			.where(eq(naturalVoices.userId, userId))
			.for('update');
		if (!settings) return false;
		const after = (await spentThisMonth(userId, tx)) + costOf(purchase);
		if (after > settings.limit * 1_000_000) return false;
		await add(tx, userId, purchase, 1);
		return true;
	});

/** Nothing was bought after all. */
export const giveBack = (userId: string, purchase: Purchase) => add(db, userId, purchase, -1);
