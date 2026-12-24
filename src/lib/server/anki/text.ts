const LINES = new Set(
	'br hr p div li ul ol dl dt dd tr table blockquote pre section article h1 h2 h3 h4 h5 h6'.split(' ')
);

const ENTITIES = new Map<string, string>([
	...Object.entries({
		quot: '"', amp: '&', apos: "'", lt: '<', gt: '>', ndash: '–', mdash: '—', lsquo: '‘',
		rsquo: '’', sbquo: '‚', ldquo: '“', rdquo: '”', bdquo: '„', lsaquo: '‹', rsaquo: '›',
		hellip: '…', bull: '•', euro: '€', trade: '™', rarr: '→', larr: '←', harr: '↔', ne: '≠',
		le: '≤', ge: '≥', minus: '−', ensp: ' ', emsp: ' ', thinsp: ' ', zwj: '\u200d',
		zwnj: '\u200c', OElig: 'Œ', oelig: 'œ', Scaron: 'Š', scaron: 'š', Yuml: 'Ÿ'
	}),
	// The upper half of Latin-1 in its order, from U+00A0: every accent of Western Europe.
	...`nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn
	sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute
	Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde
	Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave
	aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth
	ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml`
		.split(/\s+/)
		.map((name, index): [string, string] => [name, String.fromCharCode(0xa0 + index)])
]);

/**
 * The HTML of a field as plain text. The fields come from strangers and can be huge, so every step
 * here takes time in proportion to the length: no pattern may look for an end that can be missing.
 * Putting accents in order does not, so no letter may have more of them than any language needs.
 */
export function toText(html: string): string {
	const text = withoutTags(html).replace(/\[\/?(?:sound|anki):[^\]]{0,500}\]/gi, ' ');
	return clean(decode(withoutClozes(text)))
		.replace(/(\p{M}{8})\p{M}+/gu, '$1')
		.normalize('NFC')
		.replace(/\s+/g, (space) => (space.includes('\n') ? '\n' : ' '))
		.trim();
}

/** Drops what is invisible, and what the database cannot store. */
export const clean = (text: string) =>
	text.replace(/[\0-\x08\x0e-\x1f\x7f\u00ad\u200b\ufeff]/g, '');

function withoutTags(html: string) {
	let text = '';
	// What must close before there is text again: a comment, a style or a script.
	let inside = '';
	for (const [token] of html.matchAll(/<!--|-->|<\/?[a-z][^<>]*>|[^<-]+|[<-]/gi)) {
		const [, slash, name = ''] = /^<(\/?)([a-z][a-z\d]*)/i.exec(token.slice(0, 20)) ?? [];
		const tag = name.toLowerCase();
		if (inside) {
			if (token === inside || (slash && tag === inside)) inside = '';
		} else if (token === '<!--') inside = '-->';
		else if (!tag) text += token.replace(/\s+/g, ' ');
		else if (!slash && (tag === 'style' || tag === 'script')) inside = tag;
		else if (LINES.has(tag)) text += '\n';
		else if (tag === 'td' || tag === 'th') text += ' ';
	}
	return text;
}

/** `{{c1::word::hint}}` becomes `word`, also with one inside another. */
function withoutClozes(text: string) {
	if (!text.includes('{{c')) return text;
	let result = '';
	let depth = 0;
	// How deep the cloze is whose hint this is.
	let hint = 0;
	for (const part of text.split(/(\{\{c[\d,]{1,20}::|\}\}|::)/)) {
		if (part.startsWith('{{c') && part.endsWith('::')) depth++;
		else if (depth && part === '}}') {
			if (hint === depth) hint = 0;
			depth--;
		} else if (depth && part === '::') hint ||= depth;
		else if (!hint) result += part;
	}
	return result;
}

export const decode = (text: string) =>
	text.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z][a-z\d]{1,9}));/gi, (whole, dec, hex, name) => {
		if (name) return ENTITIES.get(name) ?? whole;
		const code = dec ? Number(dec) : parseInt(hex, 16);
		const valid = code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff);
		return valid ? String.fromCodePoint(code) : '\ufffd';
	});
