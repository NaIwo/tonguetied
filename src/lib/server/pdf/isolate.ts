// Takes the text out of a PDF in another process, see apart.ts.
import { runApart } from '../apart.ts';

/** `text` is empty when the pages are only pictures. */
export type ReadPdf = { pages: number; text: string };

/** Null if it is not a PDF, needs a password or is too much. */
export async function readPdfApart(file: Uint8Array): Promise<ReadPdf | null> {
	const answer = await runApart('pdf/reader.ts', file);
	return answer ? JSON.parse(answer) : null;
}
