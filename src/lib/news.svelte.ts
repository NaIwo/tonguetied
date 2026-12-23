// What is being made for them, wherever in the app they are. It comes with the page, see `listNews` in
// server/begun.ts; as long as something is being made, the app asks how far it is.
import { page } from '$app/state';
import type { Begun } from './begun.ts';
import { refresh } from './refresh.ts';
import type { Way } from './server/ways.ts';

/** In milliseconds. */
const EVERY = 3000;

class News {
	/** What was asked for since the page came. Only in a browser. */
	#latest = $state.raw<Begun[] | null>(null);
	/** What they have put aside. It is still in its place. */
	#aside = $state.raw<string[]>([]);
	#isAsking = false;

	of(way?: Way): Begun[] {
		const all: Begun[] = this.#latest ?? page.data.news ?? [];
		return way ? all.filter((one) => one.way === way) : all;
	}

	/** The latest that has come to an end, unless they are where it is shown anyway. */
	elsewhere(isShown: (one: Begun) => boolean) {
		return this.of().find(
			(one) => one.state.is !== 'making' && !isShown(one) && !this.#aside.includes(one.id)
		);
	}
	putAside({ id }: Begun) {
		this.#aside = [...this.#aside, id];
	}

	/** The page has brought what there is. */
	forget() {
		this.#latest = null;
	}

	ask = async () => {
		if (document.hidden || this.#isAsking) return;
		this.#isAsking = true;
		const stateOf = (some: Begun[]) => some.map(({ id, state }) => id + state.is).join();
		try {
			const response = await fetch('/news');
			if (!response.ok || response.redirected) return;
			const before = stateOf(this.of());
			this.#latest = await response.json();
			// What they have begun is listed on many a page.
			if (stateOf(this.of()) !== before) await refresh('app:begun');
		} catch {
			// There is no connection. It asks again.
		} finally {
			this.#isAsking = false;
		}
	};

	/** Asks until it is told to stop. */
	watch() {
		const timer = setInterval(this.ask, EVERY);
		document.addEventListener('visibilitychange', this.ask);
		return () => {
			clearInterval(timer);
			document.removeEventListener('visibilitychange', this.ask);
		};
	}
}

export const news = new News();
