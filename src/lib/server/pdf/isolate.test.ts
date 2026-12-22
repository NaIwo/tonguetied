import { expect, it } from 'vitest';
import { makePdf } from '../../../test/pdf.ts';
import { readPdfApart } from './isolate.ts';

it('puts lines back into paragraphs, across pages, without what is printed on each', async () => {
	const words = ['uno', 'dos', 'tres', 'cuatro', 'cinco'];
	const pages = words.map((word, index): [number, number, string][] => [
		[180, 560, 'El relojero'],
		[50, 500, `${word} sigue aquí, después de la página anterior, y`],
		[50, 484, 'también en la segunda línea del párrafo, porque'],
		[50, 468, `termina en la tercera, la ${word}.`],
		[50, 434, `Otro párrafo, ${word}, que no termina, sino que`],
		[200, 30, String(index + 1)]
	]);
	const read = await readPdfApart(makePdf(pages));
	expect(read?.pages).toBe(5);
	expect(read?.text).not.toContain('relojero');
	expect(read?.text).not.toMatch(/\d/);
	expect(read?.text.split('\n\n').slice(0, 2)).toEqual([
		'uno sigue aquí, después de la página anterior, y\ntambién en la segunda línea del párrafo, porque\ntermina en la tercera, la uno.',
		'Otro párrafo, uno, que no termina, sino que\ndos sigue aquí, después de la página anterior, y\ntambién en la segunda línea del párrafo, porque\ntermina en la tercera, la dos.'
	]);
});

it('tells a scan from a text', async () => {
	expect(await readPdfApart(makePdf([[], []]))).toEqual({ pages: 2, text: '' });
});

it('gives up on anything else', async () => {
	expect(await readPdfApart(Buffer.from('%PDF-1.4\nnothing in it'))).toBeNull();
	expect(await readPdfApart(Buffer.from('hola'))).toBeNull();
	expect(await readPdfApart(Buffer.alloc(0))).toBeNull();
});
