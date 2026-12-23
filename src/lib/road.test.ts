import { expect, it } from 'vitest';
import { LEVELS } from './levels.ts';
import { CHECKPOINTS, unitsOf } from './path.ts';
import { around, placeOf, restOf, swing, walked } from './road.ts';

it('comes back below after each row', () => {
	const columns = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((index) => placeOf(index, 4).column);
	expect(columns).toEqual([0, 1, 2, 3, 3, 2, 1, 0, 0]);
	expect(placeOf(3, 4)).toEqual({ row: 0, column: 3, isBack: false, turns: true });
	expect(placeOf(4, 4)).toEqual({ row: 1, column: 3, isBack: true, turns: false });
	// Whatever level it is, every stop has a place of its own.
	for (const level of LEVELS)
		for (const columns of [2, 4]) {
			const places = unitsOf(level).map((_, index) => {
				const { row, column } = placeOf(index, columns);
				return `${row} ${column}`;
			});
			expect(new Set(places).size).toBe(places.length);
		}
});

it('goes on to the end of the last row', () => {
	expect(restOf(16, 4)).toBeNull();
	expect(restOf(14, 4)).toEqual({ row: 3, from: 0, to: 2 });
	expect(restOf(10, 4)).toEqual({ row: 2, from: 2, to: 4 });
});

it('is light only as far as nothing was left out', () => {
	expect(walked(['done', 'claimed', 'now', null])).toEqual([true, true, true, false, false]);
	expect(walked(['now', null])).toEqual([false, false, false]);
	// They have begun further on.
	expect(walked([null, null, 'now', null])).toEqual([false, false, false, false, false]);
	expect(walked([null, 'skipped', 'done'])).toEqual([false, false, true, true]);
});

it('shows a few stops around one of them', () => {
	const stops = [0, 1, 2, 3, 4, 5, 6];
	expect(around(stops, 0, 5)).toEqual({ from: 0, shown: [0, 1, 2, 3, 4] });
	expect(around(stops, 3, 5)).toEqual({ from: 1, shown: [1, 2, 3, 4, 5] });
	expect(around(stops, 6, 5)).toEqual({ from: 2, shown: [2, 3, 4, 5, 6] });
	expect(around([0, 1], 1, 5)).toEqual({ from: 0, shown: [0, 1] });
});

it('draws lines that go on from each other', () => {
	const points = [{ x: 0, y: 10 }, { x: 20, y: 30 }, { x: 40, y: 10 }];
	expect(swing(points)).toEqual([
		{ from: 'M0 10', to: 'C10 10 10 30 20 30' },
		{ from: 'M20 30', to: 'C30 30 30 10 40 10' }
	]);
});

it('says what every level is for', () => {
	for (const level of LEVELS) expect(CHECKPOINTS[level].length).toBeLessThan(110);
});
