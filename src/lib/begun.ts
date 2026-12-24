// What somebody has begun or asked for, in words. See server/begun.ts, which finds it.
import type { Making } from './making.ts';
import type { Way } from './server/ways.ts';

export type State =
	| ({ is: 'making' } & Making)
	/** Nothing was made, and why. */
	| { is: 'failed'; why: string; canRetry: boolean }
	/** It is there, and they have done nothing with it. */
	| { is: 'ready' }
	/** `left`: what comes back at the end, as it went wrong. A talk only has the minutes they have talked. */
	| { is: 'begun'; done?: number; of?: number; left?: number; minutes?: number }
	/** What came of it, if there is anything to count. */
	| { is: 'done'; right?: number; of?: number; minutes?: number };

export type Begun = {
	way: Way;
	id: string;
	href: string;
	/** "8 exercises", "A recording": to go before the title. */
	what: string;
	title: string;
	/** What the title is written in, if it is not the interface. */
	lang?: string | undefined;
	/** The unit of the path it is for. */
	unit: string | null;
	state: State;
	/** They have not seen it yet, so it stands above everything else until they have. */
	isNew: boolean;
	/** When they last did something with it, in milliseconds. */
	at: number;
	/** "today", "yesterday", "20 December". */
	when: string;
};

export const countExercises = (count: number) => (count === 1 ? '1 exercise' : `${count} exercises`);

/** Stand for what they got wrong, and for the words they are learning, in place of a topic. */
export const YOUR_MISTAKES = 'Your mistakes';
export const YOUR_WORDS = 'Your words';

/** How far it is, or what came of it. */
export function describeState({ way, state, when }: Pick<Begun, 'way' | 'state' | 'when'>) {
	const parts = (what: string) => [what, when].filter(Boolean).join(' · ');
	if ('minutes' in state && state.minutes) return `${when} · ${state.minutes} min`;
	switch (state.is) {
		case 'making':
			return 'Being written';
		case 'failed':
			return parts('Could not be made');
		case 'ready':
			return parts('Ready');
		case 'done':
			return parts(state.of ? `${state.right} of ${state.of} right` : 'Done');
		case 'begun': {
			const { done = 0, of = 0, left = 0 } = state;
			if (!of) return when;
			if (way === 'reading') return parts(`Page ${done} of ${of}`);
			const open = of - done || left;
			if (way === 'listening') return parts(`${open} ${open === 1 ? 'question' : 'questions'} left`);
			return parts(done < of ? `${done} of ${of} done` : `${left} left`);
		}
	}
}

/** What there is of a topic in one way that they have not finished, whether they have begun with it or not. */
export const waitingFor = (begun: Begun[], unit: string | null, way: Way) =>
	begun.find(
		(one) => one.unit === unit && one.way === way && one.state.is !== 'done' && one.state.is !== 'failed'
	)?.href ?? null;

/** What nobody has come back to for this many days is not on Today any more. It stays in its place. */
export const FORGOTTEN_AFTER = 14;
/** More than so many new things of a place would leave no room for the place. */
export const NEW_AT_ONCE = 2;
