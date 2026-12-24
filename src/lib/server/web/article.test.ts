import { expect, it } from 'vitest';
import { articleIn } from './article.ts';
import { readPageApart } from './isolate.ts';

const SENTENCE = 'Ogni mattina il gatto di Marta aspetta il tram davanti alla panetteria.';

const page = (inside: string, head = '') =>
	`<!DOCTYPE html><html lang="it"><head><title>Il gatto del tram - Il Giornale</title>${head}</head><body>
	<header><h1>Il Giornale</h1><nav><ul><li><a href="/">Notizie di oggi, di ieri e di domani</a></li></ul></nav></header>
	${inside}
	<footer><p>Il Giornale non risponde di quello che si legge qui, e nemmeno del resto.</p></footer></body></html>`;

it('finds the article among everything around it', () => {
	const { title, text } = articleIn(
		page(`<div class="cookie-banner"><p>Usiamo i cookie per offrirti la migliore esperienza, e tu lo sai bene.</p></div>
		<main><article><h1>Il gatto del tram</h1><p class="byline">Di Anna Rossi, che scrive di animali da molti anni.</p>
		<p>${SENTENCE} <b>Nessuno</b> sa perch&eacute;&nbsp;<i>lo</i> fa<sup><a href="#1">[1]</a></sup>.</p>
		<figure><img src="x.jpg"><figcaption>Il gatto, fotografato da un passante che non si &egrave; fermato.</figcaption></figure>
		<div class="ad-slot ads"><p>Compra subito le scarpe che tutti stanno comprando in questo momento!</p></div>
		<h2>Dove va</h2><p>Scende al capolinea.<br>Poi torna.</p><h2>Vuoto</h2>
		<ul><li>Linea 3</li><li>Linea 9</li></ul>
		<p>Lo conoscono <a href="/x">tutti</a> gli autisti della linea.</p>
		<p><a href="/altro">Leggi anche: il cane che prende la metropolitana da solo ogni giorno.</a></p>
		<h2>Commenti</h2></article>
		<aside><p>${'Un altro articolo che parla di altre cose. '.repeat(9)}</p></aside></main>`)
	);
	expect(title).toBe('Il gatto del tram');
	expect(text).toBe(
		[
			`${SENTENCE} Nessuno sa perché lo fa.`,
			'## Dove va',
			'Scende al capolinea.\nPoi torna.',
			'## Vuoto',
			'• Linea 3\n• Linea 9',
			'Lo conoscono tutti gli autisti della linea.'
		].join('\n\n')
	);
});

it('keeps the beginning of an article in sections, and drops what comes after its end', () => {
	const { title, text } = articleIn(
		`<title>Pierogi – Wikipedia</title><section><p>${SENTENCE}</p><table><tr><th>Kuchnia</th><td>${SENTENCE}</td></tr></table></section>
		<section><h2>Storia</h2><p>${`${SENTENCE} `.repeat(20)}</p></section>
		<section><h2>Bibliografia</h2><ul><li>Anna Rossi, Gatti e tram, Roma, 1998, pp. 66, e molto altro ancora.</li></ul></section>`
	);
	expect(title).toBe('Pierogi');
	expect(text).toMatch(/^Ogni mattina[^#]+panetteria\.\n\n## Storia\n\nOgni/);
	expect(text).not.toContain('Kuchnia');
	expect(text).toMatch(/panetteria\.$/);
});

it('reads old pages, which stand in a table and close nothing', () => {
	const { title, text } = articleIn(
		`<HTML><TITLE>Il gatto</TITLE><BODY><TABLE><TR><TD><FONT SIZE=2>${SENTENCE}<BR><BR>${SENTENCE}<P>Fine della storia.</TABLE>`
	);
	expect({ title, text }).toEqual({ title: 'Il gatto', text: `${SENTENCE}\n${SENTENCE}\n\nFine della storia.` });
});

it('takes what is there for search engines when the browser would have to put the page together', () => {
	const about = { '@graph': [{ '@type': 'NewsArticle', headline: 'Il gatto del tram', articleBody: `${SENTENCE}\n${SENTENCE}`, isAccessibleForFree: 'False' }] };
	const { title, text, isPaid } = articleIn(
		page('<div id="root"></div>', `<script type="application/ld+json">${JSON.stringify(about)}</script><script>var x = "<p>";</script>`)
	);
	expect({ title, text, isPaid }).toEqual({ title: 'Il gatto del tram', text: `${SENTENCE}\n\n${SENTENCE}`, isPaid: true });
	expect(articleIn(page('<div id="root"></div>')).text).toBe('');
	expect(articleIn(page('', '<meta property="og:type" content="video.other">')).isVideo).toBe(true);
});

it('is quick with anything', () => {
	const started = process.cpuUsage().user;
	for (const part of ['<div>', '<a "', "<a '", '<', '<!--', '<p class="a', '</p>', '<sup>', '<script>', '&amp;', '<table>', ' <br>'])
		articleIn(part.repeat(200_000));
	expect((process.cpuUsage().user - started) / 1000).toBeLessThan(8000);
});

it('reads a page in a process of its own, in the letters that it is written in', async () => {
	const old = Buffer.from(page(`<p>${SENTENCE} Perch\xe9 lo fa?</p>`), 'latin1');
	expect((await readPageApart(old, 'iso-8859-1'))?.text).toBe(`${SENTENCE} Perché lo fa?`);
	const own = page(`<p>${SENTENCE} Perch\xe9 lo fa?</p>`, '<meta http-equiv="Content-Type" content="text/html; charset=windows-1252">');
	expect((await readPageApart(Buffer.from(own, 'latin1'), 'no-such-thing'))?.text).toContain('Perché');
	expect((await readPageApart(Buffer.from(page(`<p>${SENTENCE} Perché?</p>`)), ''))?.text).toContain('Perché');
	expect((await readPageApart(Buffer.alloc(0), ''))?.text).toBe('');
});
