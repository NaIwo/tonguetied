// Finds the article in a web page: the part with the most sentences in it, without the menus, the
// advertisements and the lists of other articles around it. Knows nothing about where it is from.
import { clean, decode } from '../anki/text.ts';

export type Article = {
	title: string;
	/** Paragraphs with an empty line between them, and headings with "## ". */
	text: string;
	/** What the page says about itself. */
	isPaid: boolean;
	isVideo: boolean;
};

type Node = {
	tag: string;
	attributes: string;
	children: (Node | string)[];
	parent: Node | null;
	depth: number;
};

const VOID = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
/** What is in these is not text. */
const RAW = new Set('script style noscript template textarea title svg math iframe object select'.split(' '));
/** A paragraph and an item of a list end by themselves where one of these begins. */
const BLOCKS = new Set(
	'address article aside blockquote body dd div dl dt fieldset figure footer form h1 h2 h3 h4 h5 h6 header hr li main nav ol p pre section table tbody td th tr ul'.split(' ')
);
const HEADINGS = new Set(['h2', 'h3', 'h4', 'h5', 'h6']);

const attribute = (attributes: string, name: string) => {
	const found = new RegExp(`(?:^|[\\s"'])${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(attributes);
	return decode(found?.[1] ?? found?.[2] ?? found?.[3] ?? '');
};

/** Where a tag ends whose name ends at `from`. Quotes can have a ">" in them, unless they never close. */
function endOfTag(html: string, from: number) {
	for (let at = from; at < html.length; at++) {
		const letter = html[at] ?? '';
		if (letter === '>') return at;
		if (letter === '"' || letter === "'") at = Math.max(at, html.indexOf(letter, at + 1));
	}
	return html.length;
}

/** As in a browser. More only happens by accident, or on purpose. */
const DEPTH_MAX = 500;

/** Takes a page apart. What is never closed ends with what it is in. Takes time in proportion to the length. */
function parse(html: string) {
	const root: Node = { tag: 'root', attributes: '', children: [], parent: null, depth: 0 };
	const raw: { tag: string; attributes: string; text: string }[] = [];
	const metas: string[] = [];
	let at = root;
	const token = /<!--[\s\S]*?(?:-->|$)|<(\/?)([a-z][a-z\d:-]*)|[^<]+|</gi;
	for (let match; (match = token.exec(html)); ) {
		const [whole, slash, name] = match;
		if (!name) {
			if (!whole.startsWith('<!--')) at.children.push(decode(whole));
			continue;
		}
		const tag = name.toLowerCase();
		const end = endOfTag(html, token.lastIndex);
		const attributes = html.slice(token.lastIndex, end);
		token.lastIndex = end + 1;
		if (slash) {
			let open: Node | null = at;
			while (open && open.tag !== tag) open = open.parent;
			if (open?.parent) at = open.parent;
			continue;
		}
		const isWhole = attributes.endsWith('/');
		if (RAW.has(tag) && !isWhole) {
			const close = new RegExp(`</${tag}\\b`, 'gi');
			close.lastIndex = end;
			const to = close.exec(html)?.index ?? html.length;
			raw.push({ tag, attributes, text: html.slice(end + 1, to) });
			token.lastIndex = to;
			continue;
		}
		if (tag === 'meta') metas.push(attributes);
		if (BLOCKS.has(tag)) {
			if (at.tag === 'p') at = at.parent ?? at;
			if (tag === 'li' && at.tag === 'li') at = at.parent ?? at;
		}
		const node: Node = { tag, attributes, children: [], parent: at, depth: at.depth + 1 };
		at.children.push(node);
		if (!VOID.has(tag) && !isWhole && node.depth < DEPTH_MAX) at = node;
	}
	return { root, raw, metas };
}

const AROUND = new Set('nav aside footer form button figure figcaption video audio menu dialog'.split(' '));
const ROLES = /^(?:navigation|complementary|banner|contentinfo|dialog|search|menu|toolbar|note)$/;
/** What people who make pages call the parts that do not belong to the article. */
const NAMES =
	/(?:^|[\s_-])(?:nav|navbar|navbox|menu|breadcrumbs?|shar(?:e|ing)|social|related|recommend(?:ed|ations?)|more-?(?:from|on)|read-?(?:more|also|next)|comments?|cookies?|consent|gdpr|newsletter|subscri(?:be|ption)|paywall|promo(?:tion)?|advert(?:isement)?s?|ads?|adv|sponsor(?:ed)?|sidebar|footer|popup|modal|overlay|toc|infobox|reflist|references|editsection|hatnote|metadata|caption|byline|author|tags?|topics|teasers?|widget|copyright|credits?|correlati|visually-hidden|sr-only|screen-reader-text)(?:$|[\s_-])/i;

/** Whether there is one of these in it, not only somewhere deep down. */
const has = (node: Node, tag: string, depth = 3): boolean =>
	node.children.some((child) => typeof child !== 'string' && (child.tag === tag || (depth > 1 && has(child, tag, depth - 1))));

function isAround(node: Node) {
	const { tag, attributes } = node;
	if (AROUND.has(tag)) return true;
	// Old pages stand in a table as a whole, but those with headings are full of numbers.
	if (tag === 'table' && has(node, 'th')) return true;
	if (!attributes || tag === 'body' || tag === 'article' || tag === 'main' || tag === 'html') return false;
	if (/(?:^|\s)hidden(?:[\s=]|$)/i.test(attributes) || attribute(attributes, 'aria-hidden') === 'true') return true;
	if (/display:\s*none/i.test(attribute(attributes, 'style'))) return true;
	if (ROLES.test(attribute(attributes, 'role'))) return true;
	return NAMES.test(`${attribute(attributes, 'class')} ${attribute(attributes, 'id')}`);
}

type Block = {
	text: string;
	/** Of a heading, from 2 on. Otherwise 0. */
	level: number;
	isItem: boolean;
	owner: Node;
	size: number;
};

/** Where a number has led to a note. Some forget the space after it. */
const NOTE = '\ufdd0';
const tidy = (text: string) =>
	text
		.replace(/\ufdd0+(?=[\p{L}\p{N}(])/gu, ' ')
		.replaceAll(NOTE, '')
		.split('\n')
		.map((line) => line.replace(/\s+/g, ' ').trim())
		.join('\n')
		.replace(/^\n+|\n+$/g, '')
		.replace(/\n{2,}/g, '\n');

/** A sentence, or something as long as one. */
const SENTENCE = /[.!?…:;»”"。！？]\s*$/;
const LONG = 80;

/** All that could be a part of the article, in the order in which it stands on the page. */
function blocksOf(root: Node) {
	const blocks: Block[] = [];
	let [text, linked] = ['', 0];
	const end = (owner: Node) => {
		const said = tidy(text);
		const isLinks = linked > said.length / 2;
		[text, linked] = ['', 0];
		if (!said || isLinks) return;
		// Something that only stands next to the article, such as a date or "Read more".
		const level = HEADINGS.has(owner.tag) ? Number(owner.tag[1]) : 0;
		const size = level || !(SENTENCE.test(said) || said.length >= LONG) ? 0 : said.length;
		blocks.push({ text: said, level, isItem: owner.tag === 'li', owner, size });
	};
	const walk = (node: Node, isLink: boolean) => {
		for (const child of node.children) {
			if (typeof child === 'string') {
				text += child.replace(/\s+/g, ' ');
				if (isLink) linked += child.trim().length;
			} else if (child.tag === 'br') text += '\n';
			else if (child.tag === 'sup' && has(child, 'a')) text += NOTE;
			else if (!isAround(child)) {
				const isBlock = BLOCKS.has(child.tag);
				if (isBlock) end(node);
				// A source is as little to read as a link.
				walk(child, isLink || child.tag === 'a' || child.tag === 'cite');
				if (isBlock) end(child);
			}
		}
	};
	walk(root, false);
	end(root);
	return blocks;
}

const PARTS = new Set(['section', 'blockquote', 'ul', 'ol', 'li', 'p', 'td', 'tr']);
/** The smallest part of the page that has nearly all of its sentences. */
function partWith(blocks: Block[], root: Node) {
	const sizes = new Map<Node, number>();
	for (const { owner, size } of blocks)
		for (let node: Node | null = owner; node; node = node.parent) sizes.set(node, (sizes.get(node) ?? 0) + size);
	const all = sizes.get(root) ?? 0;
	let best = root;
	// What says that it is the article is believed as long as it has half of the text.
	for (const [node, size] of sizes) {
		// Only a part of an article, however long.
		if (PARTS.has(node.tag)) continue;
		const isNamed =
			node.tag === 'article' || /\barticleBody\b/.test(attribute(node.attributes, 'itemprop'));
		if (size >= all * (isNamed ? 0.5 : 0.8) && (sizes.get(best) ?? 0) >= size && node.depth > best.depth) best = node;
	}
	return best;
}
const isIn = (node: Node, part: Node) => {
	for (let one: Node | null = node; one; one = one.parent) if (one === part) return true;
	return false;
};

/** What a page tells search engines about itself. */
function describedIn(raw: ReturnType<typeof parse>['raw']) {
	const found: Record<string, unknown>[] = [];
	const collect = (value: unknown, depth = 0) => {
		if (!value || typeof value !== 'object' || depth > 4) return;
		if (Array.isArray(value)) for (const one of value) collect(one, depth + 1);
		else {
			found.push(value as Record<string, unknown>);
			collect((value as Record<string, unknown>)['@graph'], depth + 1);
		}
	};
	for (const { tag, attributes, text } of raw) {
		if (tag !== 'script' || !attribute(attributes, 'type').includes('ld+json')) continue;
		try {
			collect(JSON.parse(text));
		} catch {
			// Nothing depends on it.
		}
	}
	return found;
}
const string = (value: unknown) => (typeof value === 'string' ? tidy(decode(value)) : '');

const same = (one: string, other: string) => one.toLowerCase() === other.toLowerCase();
/** Shorter than that it is not the article, but whatever else was on the page. */
const SHORT = 600;

/** What comes after the end of an article in an encyclopedia, in the languages with the most of them. */
const APPENDIX =
	/^(?:notes?|references|sources|see also|external links|further reading|bibliograph(?:y|ie)|bibliograf[ií]a|voci correlate|altri progetti|collegamenti esterni|véase también|referencias|enlaces externos|notes et références|références|voir aussi|liens externes|einzelnachweise|weblinks|literatur|siehe auch|referências|ver também|ligações externas|przypisy|zobacz też|linki zewnętrzne|bronnen|zie ook|externe links|noter|se även|källor|externa länkar)$/i;

/** Headings with nothing below them say nothing, and items of a list stand below each other. */
function written(blocks: Block[]) {
	const kept = blocks.filter(({ level }, index) => {
		const next = blocks[index + 1];
		return !level || (next && (!next.level || next.level > level));
	});
	return kept
		.map(({ text, level, isItem }, index) => {
			const line = level ? `## ${text.replaceAll('\n', ' ')}` : isItem ? `• ${text.replaceAll('\n', ' ')}` : text;
			return index ? (isItem && kept[index - 1]?.isItem ? '\n' : '\n\n') + line : line;
		})
		.join('');
}

const SEPARATOR = /\s+[|–—·•»-]\s+/;

export function articleIn(html: string): Article {
	const { root, raw, metas } = parse(html);
	const metaOf = (name: string) => {
		const meta = metas.find((one) => [attribute(one, 'property'), attribute(one, 'name')].includes(name));
		return meta ? tidy(attribute(meta, 'content')) : '';
	};
	const described = describedIn(raw);

	/** The name of the page in its tab, often with that of the site after it. */
	const tab = tidy(decode(raw.find(({ tag }) => tag === 'title')?.text ?? ''));
	const site = metaOf('og:site_name');
	const isName = (text: string) => Boolean(text) && !same(text, site) && tab.toLowerCase().includes(text.toLowerCase());
	const headline = string(described.find(({ headline }) => headline)?.headline);
	const shared = metaOf('og:title') || metaOf('twitter:title') || headline || tab;
	const [named = shared] = [...headingsIn(root), headline].filter(isName).sort((one, other) => other.length - one.length);
	const parts = named.split(SEPARATOR);
	const title = parts.length > 1 && (named === tab || same(parts.at(-1) ?? '', site)) ? (parts[0] ?? '') : named;

	const blocks = blocksOf(root);
	const part = partWith(blocks, root);
	const own = blocks.filter(({ owner, text, level }) => isIn(owner, part) && !(level && same(text, title)));
	const appendix = own.findIndex(({ text, level }) => level && APPENDIX.test(text));
	const inside = appendix > 0 ? own.slice(0, appendix) : own;
	// What comes before the first sentence and after the last one is not a part of it.
	const first = inside.findIndex(({ size }) => size > 0);
	const last = inside.findLastIndex(({ size }) => size > 0);
	const from = first > 0 && inside[first - 1]?.level ? first - 1 : Math.max(0, first);
	const found = written(inside.slice(from, last + 1));
	// Some only put the text together in the browser, but have it here for search engines.
	const other = string(described.find(({ articleBody }) => articleBody)?.articleBody).replaceAll('\n', '\n\n');
	return {
		title: clean(title),
		text: clean(found.length < SHORT && other.length > found.length ? other : found),
		isPaid: described.some(({ isAccessibleForFree: free }) => free === false || /^false$/i.test(string(free))),
		isVideo: metaOf('og:type').startsWith('video')
	};
}

/** The big headings of a page. The name of the site is often one of them. */
const headingsIn = (node: Node): string[] =>
	node.tag === 'h1'
		? [tidy(wordsOf(node))]
		: node.children.flatMap((child) => (typeof child === 'string' ? [] : headingsIn(child)));
const wordsOf = ({ children }: Node): string =>
	children.map((child) => (typeof child === 'string' ? child : child.tag === 'br' ? ' ' : wordsOf(child))).join('');
