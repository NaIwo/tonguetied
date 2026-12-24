import { expect, it } from 'vitest';
import { ICONS } from './icons.ts';
import { LEVELS } from './levels.ts';
import { findScene, SCENES, scenesAround } from './scenes.ts';

it('has enough scenes for every level, each of them its own', () => {
	const all = LEVELS.flatMap((level) => SCENES[level]);
	for (const level of LEVELS) expect(SCENES[level]).toHaveLength(8);
	expect(new Set(all.map(({ id }) => id)).size).toBe(all.length);
	expect(new Set(all.map(({ title }) => title)).size).toBe(all.length);
	for (const { icon, part } of all) {
		expect(ICONS).toHaveProperty(icon);
		expect(part).toMatch(/^You /);
	}
	expect(findScene('bar')?.title).toBe('Order at a bar');
	expect(findScene('toString')).toBeNull();
});

it('offers what is a little easier and a little harder', () => {
	expect(scenesAround('A1').map(({ name }) => name)).toEqual(['Harder']);
	expect(scenesAround('C2').map(({ name }) => name)).toEqual(['Easier']);
	expect(scenesAround('B1').map(({ scenes }) => scenes)).toEqual([SCENES.A2, SCENES.B2]);
});
