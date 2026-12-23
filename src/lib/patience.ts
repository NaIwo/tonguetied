const RETRY_AFTER = 2000;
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
	return async (input, init) => {
		const address = typeof input === 'string' && URL.parse(input, here());
		const asked = address && pageOf(address.href);
		if (!asked || !asked.isData || asked.page !== pageOf(here()).page) return fetch(input, init);
		for (;;) {
			try {
				const response = await fetch(input, init);
				// All of it, as the connection may also be lost in the middle.
				const body = await response.arrayBuffer();
				if (!NOT_THERE.includes(response.status)) return new Response(body, response);
			} catch {
				// No connection.
			}
			await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER));
		}
	};
}
