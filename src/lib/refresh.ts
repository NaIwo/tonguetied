// SvelteKit drops a refresh when another one begins: whoever waited for it goes on with the page as it
// was, and news that come faster than a page is loaded never let it change. So whatever is loaded again
// goes through here, and what nobody waits for begins only once everything else is there.
import { invalidate, invalidateAll } from '$app/navigation';

const underWay = new Set<Promise<unknown>>();

/** For what somebody has just done, such as sending a form: at once. */
export async function atOnce(load: () => Promise<unknown>) {
	const loading = load();
	underWay.add(loading);
	try {
		await loading;
	} finally {
		underWay.delete(loading);
	}
}

/** For news: the whole page, or only what depends on this name. */
export async function refresh(what?: string) {
	while (underWay.size) await Promise.allSettled(underWay);
	await atOnce(() => (what ? invalidate(what) : invalidateAll()));
}
