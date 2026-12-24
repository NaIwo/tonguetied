import { expect, it } from 'vitest';
import type { Level } from '../../levels.ts';
import { SECTIONS, type Ease, type Kind } from '../../reading.ts';
import type { Learner } from '../learner.ts';
import { IDEAS, ideasPrompt, takeKind, writerPrompt } from './prompts.ts';

const learner = (interests: string) =>
	({
		...{ name: 'Sam', level: 'A1', interests },
		...{ learning: { code: 'es', name: 'Spanish' }, native: { code: 'en', name: 'English' } }
	}) as Learner;
const pagesOf = (prompt: string) => [...prompt.matchAll(/^\d+\. (.+)$/gm)].map(([, page]) => page);

it('asks for as many ideas as there is room for, about an interest if there are any', () => {
	for (const { kind } of SECTIONS)
		for (const interests of ['', 'chess']) {
			const fields = pagesOf(ideasPrompt(learner(interests), kind));
			expect(new Set(fields).size).toBe(IDEAS);
			expect(fields.some((field) => /their interests|reader’s interests/.test(field ?? ''))).toBe(Boolean(interests));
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
	for (const kind of ['story', 'article'] as const) expect(prompt(kind)).toContain('Never a name and a colon');
	expect(prompt('dialogue')).toContain('starting with the name and a colon');
	expect(prompt('letter')).not.toContain('colon');
});

it('asks for as many words as were promised, more at a higher level', () => {
	const rules = { hasUnit: false, hasWish: true, web: false };
	const wordsAt = (level: Level) =>
		/About (\d+) words/.exec(writerPrompt({ ...learner(''), level }, { length: 'short', ease: 'harder' }, rules))?.[1];
	expect([wordsAt('A1'), wordsAt('B1')]).toEqual(['120', '220']);
});

it('has Claude say what it has made of a topic, only if nobody else has', () => {
	const rules = { hasUnit: false, hasWish: true, web: false };
	expect(writerPrompt(learner(''), { length: 'short' }, rules)).toContain('one word that says what it is');
	expect(writerPrompt(learner(''), { length: 'short', kind: 'letter' }, rules)).not.toContain('one word that says');
	expect(takeKind('Letter\n# Hola')).toEqual({ kind: 'letter', text: '# Hola' });
	expect(takeKind('# Letter\nHola')).toEqual({ kind: null, text: '# Letter\nHola' });
});

it('writes at another level when that is asked for', () => {
	const rules = { hasUnit: false, hasWish: true, web: false };
	const levelOf = (ease: Ease) =>
		/at level (\w\d)/.exec(writerPrompt(learner(''), { length: 'short', ease }, rules))?.[1];
	expect([levelOf('easier'), levelOf('usual'), levelOf('harder')]).toEqual(['A1', 'A1', 'A2']);
});
