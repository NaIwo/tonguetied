// A program of its own, run by isolate.ts: takes a PDF on its input and writes how many pages it
// has and the text in them, or nothing if it cannot read it.
import { getDocumentProxy } from 'unpdf';
import { joinPages, linesOf, type Piece } from './text.ts';

const PAGES_MAX = 2000;

const chunks: Buffer[] = [];
for await (const chunk of process.stdin) chunks.push(chunk);

let answer = '';
try {
	const pdf = await getDocumentProxy(new Uint8Array(Buffer.concat(chunks)), { verbosity: 0 });
	const pages: string[][] = [];
	for (let number = 1; number <= Math.min(pdf.numPages, PAGES_MAX); number++) {
		const page = await pdf.getPage(number);
		const { items } = await page.getTextContent();
		pages.push(linesOf(items.filter((item): item is Piece & typeof item => 'str' in item)));
		page.cleanup();
	}
	answer = JSON.stringify({ pages: pdf.numPages, text: joinPages(pages) });
} catch {
	// What is wrong with it does not help anybody.
}
process.stdout.write(answer, () => process.exit(0));
