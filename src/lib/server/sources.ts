// What a search of the web has found, from the tool itself and not from what Claude says about it.
const MAX = 3;
const ADDRESS_MAX = 1000;

/** The words of a text that say what it is about, as far as length can tell. */
const wordsOf = (text: string) => new Set(text.toLowerCase().match(/[\p{L}\p{M}\p{N}]{4,}/gu) ?? []);

/**
 * The addresses to name under an answer, each site once. First those whose titles have the most in
 * common with the answer, as a search also finds what is only next to it.
 */
export function sourcesOf(searches: unknown[], answer: string): string[] {
	const words = wordsOf(answer);
	const pages = searches
		.flatMap(pagesIn)
		.map(({ url, title }) => ({ url, shared: wordsOf(title).intersection(words).size }))
		.sort((one, other) => other.shared - one.shared);
	const sites = new Map<string, string>();
	for (const { url } of pages) {
		const site = url.host.replace(/^www\./, '');
		if (!sites.has(site)) sites.set(site, url.href);
	}
	return [...sites.values()].slice(0, MAX);
}

/** `{ results: [{ content: [{ title, url }] }, "a summary"] }` */
function pagesIn(search: unknown) {
	const results = (search as { results?: unknown } | null)?.results;
	if (!Array.isArray(results)) return [];
	const found: unknown[] = results.flatMap((one) => (Array.isArray(one?.content) ? one.content : []));
	return found.flatMap((page) => {
		const { url: address, title } = (page ?? {}) as { url?: unknown; title?: unknown };
		const url = typeof address === 'string' ? URL.parse(address) : null;
		if (url?.protocol !== 'https:' || url.username || url.port || url.href.length > ADDRESS_MAX) return [];
		return [{ url, title: typeof title === 'string' ? title : '' }];
	});
}
