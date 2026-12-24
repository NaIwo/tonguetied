// Where somebody has come from, for the arrow at the top of a page. Without JavaScript, and after the
// page has been loaded again, the arrow goes to the place the page belongs to.
import { MODES } from './modes.ts';

type Back = { href: string; name: string };

const placeAt = (path: string) => MODES.find(({ href }) => href === path)?.name;
/** Words and settings are looked at on the way, wherever that is. */
const isAside = (path: string) => /^\/(words\/[\da-f]+-[\da-f-]+|settings\/[a-z]+)$/.test(path);

/** The first questions, which lead on to the first lesson. */
const isQuestion = (path: string) => /^\/settings\/(native|language|level)$/.test(path);

export class Trail {
	#before = $state.raw<Back[]>([]);

	follow(from: URL | null, to: URL) {
		const pathOf = ({ href }: Back) => href.split('?')[0];
		const again = this.#before.findIndex((back) => pathOf(back) === to.pathname);
		if (placeAt(to.pathname)) this.#before = [];
		else if (again >= 0) this.#before = this.#before.slice(0, again);
		else if (from && isQuestion(from.pathname) && !to.pathname.startsWith('/settings')) this.forget();
		else if (from && from.pathname !== to.pathname) {
			const place = placeAt(from.pathname);
			if (place || isAside(from.pathname) || isAside(to.pathname))
				this.#before = [
					...this.#before,
					{ href: from.pathname + from.search, name: place ?? 'Back' }
				];
		}
	}

	forget() {
		this.#before = [];
	}

	get last() {
		return this.#before.at(-1);
	}
}

export const trail = new Trail();
