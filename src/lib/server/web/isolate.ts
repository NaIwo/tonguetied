// Finds the article in a web page in another process, see apart.ts.
import { runApart } from '../apart.ts';
import type { Article } from './article.ts';

/** Null if the page is too much. */
export async function readPageApart(data: Uint8Array, charset: string): Promise<Article | null> {
	const answer = await runApart('web/reader.ts', Buffer.concat([Buffer.from(`${charset}\n`), data]));
	return answer ? JSON.parse(answer) : null;
}
