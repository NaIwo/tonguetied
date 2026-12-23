import { invalidateAll } from '$app/navigation';

/**
 * Loads the data of the page again, once the app can be reached. Without a connection SvelteKit
 * would put an error in the place of the page, although nobody has asked for anything.
 */
export async function refresh() {
	const response = await fetch('/health', { cache: 'no-store' });
	if (!response.ok) throw new Error(`/health: ${response.status}`);
	await invalidateAll();
}
