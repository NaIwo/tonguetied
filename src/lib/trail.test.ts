import { expect, it } from 'vitest';
import { Trail } from './trail.svelte.ts';

const WORD = '/words/0198c2f0-0000-7000-8000-000000000000';

/** Where the arrow goes on the last of these pages. */
function walk(...paths: string[]) {
	const trail = new Trail();
	const urls = paths.map((path) => new URL(path, 'http://localhost'));
	for (const [index, url] of urls.entries()) trail.follow(urls[index - 1] ?? null, url);
	return trail.last?.href;
}

it('goes back to where somebody came from', () => {
	expect(walk('/today', '/lessons/1')).toBe('/today');
	expect(walk('/lessons', '/lessons/1')).toBe('/lessons');
	expect(walk('/words?show=hard', WORD)).toBe('/words?show=hard');
	expect(walk('/practice', '/settings/practice')).toBe('/practice');
	expect(walk('/words', '/words/anki', '/settings/words')).toBe('/words/anki');
	expect(walk('/practice/1')).toBeUndefined();
});

it('does not go through all that was done in between', () => {
	expect(walk('/today', '/lessons/1', '/practice/2', '/listening/3')).toBe('/today');
	expect(walk('/today', '/lessons/1', '/practice', '/practice/2')).toBe('/practice');
	expect(walk('/today', '/lessons/1', '/today')).toBeUndefined();
});

it('comes back from a word to what it was looked up in', () => {
	expect(walk('/today', '/lessons/1', WORD)).toBe('/lessons/1');
	expect(walk('/today', '/lessons/1', WORD, '/lessons/1')).toBe('/today');
	expect(walk('/words', WORD, WORD.replace('0198', '0199'), WORD)).toBe('/words');
});

it('does not go back to the first questions', () => {
	expect(walk('/settings/native', '/settings/language', '/settings/level', '/lessons/1')).toBeUndefined();
	expect(walk('/settings/level', '/lessons/1', WORD)).toBe('/lessons/1');
	// In the settings they are pages like any other.
	expect(walk('/settings', '/settings/level')).toBe('/settings');
});
