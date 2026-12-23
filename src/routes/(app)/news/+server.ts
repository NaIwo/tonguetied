import { json } from '@sveltejs/kit';
import { listNews } from '#lib/server/begun.ts';
import { clockFor } from '#lib/server/day.ts';
import { requireLearner } from '#lib/server/user.ts';
import type { RequestHandler } from './$types';

/** What is being made, and what has come of it. Asked for as long as something is. */
export const GET: RequestHandler = async ({ locals, cookies }) =>
	json(await listNews(await requireLearner(locals), clockFor(cookies)));
