const RETRY_AFTER = 2000;
const RETRY_AFTER_MAX = 30_000;
/** What a proxy answers while the app is starting. */
const NOT_THERE = [502, 503, 504];

/** Without what SvelteKit adds to ask for the data of a page. */
function pageOf(address: string) {
	const url = new URL(address);
	const isData = url.pathname.endsWith('/__data.json');
	for (const key of [...url.searchParams.keys()])
		if (key.startsWith('x-sveltekit-')) url.searchParams.delete(key);
	const path = url.pathname.replace(/\/__data\.json$/, '').replace(/\/$/, '');
	return { isData, page: `${url.origin}${path}?${url.searchParams}` };
}

/**
 * A `fetch` that waits for the connection when the page somebody is on loads its data again.
 * SvelteKit would put an error of the browser in the place of the page, with all that was on it,
 * although nobody has asked for anything. Whatever people ask for themselves fails as always.
 */
export function patient(fetch: typeof globalThis.fetch, here: () => string): typeof globalThis.fetch {
	/** The latest request for each address. The ones before leave the waiting to it. */
	const latest = new Map<string, Promise<Response>>();

	async function wait(address: string, page: string, isLatest: () => boolean, init?: RequestInit) {
		for (let pause = RETRY_AFTER; ; pause = Math.min(pause * 1.5, RETRY_AFTER_MAX)) {
			try {
				const response = await fetch(address, init);
				// All of it, as the connection may also be lost in the middle.
				const body = await response.arrayBuffer();
				if (!NOT_THERE.includes(response.status)) return new Response(body, response);
			} catch {
				// No connection.
			}
			if (isLatest()) await new Promise((resolve) => setTimeout(resolve, pause));
			// They have gone on. An error would still take them back to the page they have left.
			if (pageOf(here()).page !== page) return null;
			if (!isLatest()) return latest.get(address) ?? null;
		}
	}

	return async (input, init) => {
		const url = typeof input === 'string' && URL.parse(input, here());
		const asked = url && pageOf(url.href);
		if (!asked || !asked.isData || asked.page !== pageOf(here()).page) return fetch(input, init);
		const { href } = url;
		const answer: Promise<Response> = wait(href, asked.page, () => latest.get(href) === answer, init).then(
			(response) => {
				if (latest.get(href) === answer) latest.delete(href);
				return response ?? new Promise<never>(() => {});
			}
		);
		latest.set(href, answer);
		return (await answer).clone();
	};
}
