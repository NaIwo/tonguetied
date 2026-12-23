import { eq } from 'drizzle-orm';
import { beforeAll, expect, it, vi } from 'vitest';
import { askClaude } from './claude.ts';
import { db, migrate } from './db.ts';
import { usage } from './schema.ts';
import { keepUsage } from './usage.ts';
import { createUser } from './users.ts';

beforeAll(migrate);

it('adds up what was used, by task', async () => {
	keepUsage();
	const user = await createUser('usage', 'good-password');
	const ask = (task: string) =>
		askClaude({ user: user!.id, task, model: 'opus', effort: 'low', system: 'Teach.', prompt: 'Hola' });
	await ask('lesson');
	await ask('lesson');
	await ask('review');
	await vi.waitFor(async () => {
		const rows = await db.select().from(usage).where(eq(usage.userId, user!.id)).orderBy(usage.task);
		expect(rows).toMatchObject([
			{ task: 'lesson', calls: 2, input: 6, cacheWrites: 10, cacheReads: 14, output: 22 },
			{ task: 'review', calls: 1, input: 3 }
		]);
	});
});
