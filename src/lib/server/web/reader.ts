// A program of its own, run by isolate.ts: takes a web page on its input, after a line with the
// charset that the server has named, and writes the article that is in it.
import { articleIn } from './article.ts';

const chunks: Buffer[] = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const input = Buffer.concat(chunks);
const end = input.indexOf('\n');
const page = input.subarray(end + 1);

/** The one that the server names, or the page itself near its beginning. */
const named = [
	input.toString('latin1', 0, end),
	/<meta[^>]{0,200}charset\s*=\s*["']?([\w-]+)/i.exec(page.toString('latin1', 0, 4096))?.[1] ?? '',
	'utf-8'
];
let html = '';
for (const charset of named) {
	if (!charset) continue;
	try {
		html = new TextDecoder(charset).decode(page);
		break;
	} catch {
		// There is no such charset.
	}
}
process.stdout.write(JSON.stringify(articleIn(html)), () => process.exit(0));
