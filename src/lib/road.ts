// The road through a level: where its stops are, and how much of it lies behind somebody.

/** done, claimed and skipped as in the database; `now` is where they are. */
export type StopState = 'now' | 'done' | 'claimed' | 'skipped' | null;
export const STATE_NAMES = { now: 'Now', done: 'Done', claimed: 'Known', skipped: 'Skipped' } as const;

export const isOver = (state: StopState) => state !== null && state !== 'now';

/**
 * For each stop, whether the way to it has been walked, and at the end whether the way to the
 * checkpoint has. It only has where nothing was left out, as people can begin anywhere.
 */
export const walked = (states: StopState[]): boolean[] => [
	...states.map((state, index) =>
		index ? state !== null && isOver(states[index - 1] ?? null) : isOver(state)
	),
	isOver(states.at(-1) ?? null)
];

/** The road goes to the right, turns, and comes back below: where the stop is, counted from 0. */
export function placeOf(index: number, columns: number) {
	const row = Math.floor(index / columns);
	const isBack = row % 2 === 1;
	const step = index % columns;
	return { row, column: isBack ? columns - 1 - step : step, isBack, turns: step === columns - 1 };
}

/** The columns that are left after the last stop of so many. Null if there are none. */
export function restOf(stops: number, columns: number) {
	const taken = stops % columns;
	if (!taken) return null;
	const { row, isBack } = placeOf(stops - 1, columns);
	return isBack ? { row, from: 0, to: columns - taken } : { row, from: taken, to: columns };
}

/** The stops to show around one of them, when there is no room for more than `most`. */
export function around<Stop>(stops: Stop[], at: number, most: number) {
	const from = Math.max(0, Math.min(at - Math.floor(most / 2), stops.length - most));
	return { from, shown: stops.slice(from, from + most) };
}

/** Lines that swing from point to point, each beginning where the last one ends. */
export const swing = (points: { x: number; y: number }[]) =>
	points.slice(1).map(({ x, y }, index) => {
		const from = points[index] ?? { x: 0, y: 0 };
		const middle = (from.x + x) / 2;
		return { from: `M${from.x} ${from.y}`, to: `C${middle} ${from.y} ${middle} ${y} ${x} ${y}` };
	});
