import { sql } from 'drizzle-orm';
import { db } from '#lib/server/db.ts';

export async function GET() {
	await db.execute(sql`select 1`);
	return new Response('ok');
}
