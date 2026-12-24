// Keeps sounds in the database, so that nothing is spoken twice. The ones nobody has listened to for
// the longest time go first, and those somebody has paid for go last.
import { and, eq, lt, sql } from 'drizzle-orm';
import { db } from '../db.ts';
import { sounds } from '../schema.ts';

const MB = 1024 * 1024;

export type Kept = {
	sound: Buffer;
	/** When each of its words begins, in seconds, if that is known. */
	words: number[] | null;
};

export class SoundCache {
	#max: number;
	/** What the sounds take up together. Null until they have been counted. */
	#size: Promise<number> | null = null;
	#tidying: Promise<void> | null = null;

	constructor(max = 500 * MB) {
		this.#max = max;
	}

	async has(key: string) {
		return (await db.$count(sounds, eq(sounds.key, key))) > 0;
	}

	async read(key: string): Promise<Kept | null> {
		const [kept] = await db.select({ sound: sounds.sound, words: sounds.words }).from(sounds).where(eq(sounds.key, key));
		if (!kept) return null;
		// Once a day is enough to know what is still used, and listening again stays a mere read.
		void db
			.update(sounds)
			.set({ usedAt: sql`now()` })
			.where(and(eq(sounds.key, key), lt(sounds.usedAt, sql`now() - interval '1 day'`)))
			.catch(() => {});
		return kept;
	}

	async write(key: string, { sound, words }: Kept, userId?: string) {
		const added = await db
			.insert(sounds)
			.values({ key, sound, words, size: sound.length, userId })
			.onConflictDoNothing()
			.returning({ key: sounds.key });
		if (!added.length) return;
		const size = (this.#size = this.#size ? this.#size.then((all) => all + sound.length) : this.#measure());
		// Counted anew the next time, if that did not work.
		size.catch(() => (this.#size = null));
		if ((await size) > this.#max)
			await (this.#tidying ??= this.#tidy().finally(() => (this.#tidying = null)));
	}

	async #measure() {
		const [all] = await db.select({ size: sql<string>`coalesce(sum(${sounds.size}), 0)` }).from(sounds);
		return Number(all?.size ?? 0);
	}

	/** Makes some more room than needed, or it would have to be done again with every sound. */
	async #tidy() {
		await db.execute(sql`
			delete from ${sounds} where key in (
				select key from (
					select key, sum(size) over (order by user_id is null, used_at desc, key) as total from ${sounds}
				) as latest where total > ${Math.floor(this.#max * 0.9)}
			)`);
		this.#size = Promise.resolve(await this.#measure());
	}
}
