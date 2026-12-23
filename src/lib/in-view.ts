// Keeps what is being read aloud in sight, but never takes the page away from somebody who scrolls.

/** After they have scrolled, the page is left alone for so long. In milliseconds. */
const LEFT_ALONE = 4000;
/** Where the line goes, as a part of what can be seen. */
const PLACE = 0.25;

const KEYS = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', 'Tab'];

let scrolledAt = -LEFT_ALONE;
/** Call it in an effect of a page that uses `bringIntoView`. */
export function noticeScrolling() {
	const stop = new AbortController();
	const notice = (event: Event) => {
		if (!(event instanceof KeyboardEvent) || KEYS.includes(event.key)) scrolledAt = performance.now();
	};
	for (const type of ['wheel', 'touchmove', 'keydown'])
		addEventListener(type, notice, { passive: true, signal: stop.signal });
	return () => stop.abort();
}

export const scrollGently = (top: number) => {
	const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;
	scrollBy({ top, behavior: isCalm ? 'auto' : 'smooth' });
};

type How = {
	/** They have asked for it just now, so it does not matter if they have scrolled. */
	isWanted?: boolean;
	/** What lies at the bottom of the page and covers the rest. */
	above?: string;
};

/** Scrolls when these parts of a line are not to be seen. */
export function bringIntoView(parts: Element[], { isWanted = false, above = '.dock' }: How = {}) {
	const [first, last] = [parts[0], parts.at(-1)];
	if (!first?.checkVisibility() || !last || (!isWanted && performance.now() - scrolledAt < LEFT_ALONE)) return;
	const bottom = document.querySelector(above)?.getBoundingClientRect().top ?? innerHeight;
	const [{ top }, end] = [first.getBoundingClientRect(), last.getBoundingClientRect().bottom];
	if (top < 8 || end > bottom - 8) scrollGently(top - bottom * PLACE);
}
