// Adds up what Claude is used for, by day, so that it can be seen what costs how much.
import { sql } from 'drizzle-orm';
import { trackUsage } from './claude.ts';
import { db } from './db.ts';
import { describeError } from './log.ts';
import { usage } from './schema.ts';

const NAMES = {
	calls: 'calls',
	input: 'input',
	cacheWrites: 'cache_writes',
	cacheReads: 'cache_reads',
	output: 'output'
};
const add = (column: keyof typeof NAMES) =>
	sql`${usage[column]} + excluded.${sql.identifier(NAMES[column])}`;

export function keepUsage() {
	trackUsage(({ user, task, model }, tokens) => {
		db.insert(usage)
			.values({ userId: user, task, model, calls: 1, ...tokens })
			.onConflictDoUpdate({
				target: [usage.userId, usage.day, usage.task, usage.model],
				set: {
					calls: add('calls'),
					input: add('input'),
					cacheWrites: add('cacheWrites'),
					cacheReads: add('cacheReads'),
					output: add('output')
				}
			})
			// An answer is worth more than counting it.
			.catch((error: unknown) => console.error(describeError(error)));
	});
}
