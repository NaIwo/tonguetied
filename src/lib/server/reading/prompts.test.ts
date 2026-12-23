import { expect, it } from 'vitest';
import type { Ease, Kind } from '../../reading.ts';
import type { Learner } from '../learner.ts';
import { ideasPrompt, writerPrompt } from './prompts.ts';

const learner = (interests: string) =>
	({
		...{ name: 'Sam', level: 'A1', interests },
		...{ learning: { code: 'es', name: 'Spanish' }, native: { code: 'en', name: 'English' } }
	}) as Learner;
const pagesOf = (prompt: string) => [...prompt.matchAll(/^\d\. (.+)$/gm)].map(([, page]) => page);

it('asks for ideas of five kinds, and for one about an interest if there are any', () => {
	for (const interests of ['', 'chess'])
		for (let run = 0; run < 20; run++) {
			const pages = pagesOf(ideasPrompt(learner(interests)));
			expect(new Set(pages).size).toBe(5);
			expect(pages.some((page) => page?.includes('their interests'))).toBe(Boolean(interests));
		}
});

it('puts the subject of a text before the unit, unless it is written for the unit', () => {
	const rules = (hasWish: boolean, hasUnit = true) =>
		writerPrompt(learner(''), { length: 'short' }, { hasUnit, hasWish, web: false });
	expect(rules(true)).toContain('The subject and the facts go first');
	expect(rules(false)).toContain('people in it do what the unit is for, several times');
	expect(rules(true, false)).not.toContain('the unit');
});

it('tells a story in paragraphs, and has lines with names only in a dialogue', () => {
	const rules = { hasUnit: false, hasWish: false, web: false };
	const prompt = (kind?: Kind) => writerPrompt(learner(''), { length: 'short', kind }, rules);
	expect(prompt()).toContain('A story, told as in a book');
	for (const kind of ['story', 'article'] as const) expect(prompt(kind)).toContain('Never a name and a colon');
	expect(prompt('dialogue')).toContain('starting with the name and a colon');
	expect(prompt('letter')).not.toContain('colon');
});

it('writes at another level when that is asked for', () => {
	const rules = { hasUnit: false, hasWish: true, web: false };
	const levelOf = (ease: Ease) =>
		/at level (\w\d)/.exec(writerPrompt(learner(''), { length: 'short', ease }, rules))?.[1];
	expect([levelOf('easier'), levelOf('usual'), levelOf('harder')]).toEqual(['A1', 'A1', 'A2']);
});
