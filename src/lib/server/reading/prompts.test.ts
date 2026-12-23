import { expect, it } from 'vitest';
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
		writerPrompt(learner(''), 'short', { hasUnit, hasWish, web: false });
	expect(rules(true)).toContain('The subject and the facts go first');
	expect(rules(false)).toContain('people in it do what the unit is for, several times');
	expect(rules(true, false)).not.toContain('the unit');
});
