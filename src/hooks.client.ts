import { page } from '$app/state';
import { patient } from '#lib/patience.ts';

export function init() {
	window.fetch = patient(window.fetch.bind(window), () => page.url.href);
}
