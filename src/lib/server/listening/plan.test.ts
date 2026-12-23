import { describe, expect, it } from 'vitest';
import { planFor } from './plan.ts';

const settings = { roundLength: 12, unwantedKinds: [], answerMode: 'type' } as const;

describe('what is asked about a recording', () => {
	it('is a mix that starts with what it is about', () => {
		const { exercises, words } = planFor('A2', null, { ...settings, roundLength: 8 });
		expect(Object.keys(exercises)[0]).toBe('question');
		expect(Object.values(exercises).reduce((sum, number) => sum + number)).toBe(8);
		expect(exercises).toMatchObject({ missing: 1, dictation: 1, reply: 1, details: 1, spot: 1 });
		expect(words).toBeLessThan(planFor('B2', null, settings).words);
	});

	it('has no form to fill in for those who would rather choose, unless they ask for one', () => {
		const choose = { ...settings, answerMode: 'choose' } as const;
		expect(planFor('A2', null, choose).exercises).not.toHaveProperty('details');
		expect(planFor('A2', 'details', choose).exercises).toHaveProperty('details');
	});

	it('is not more than a short recording has to offer', () => {
		const { exercises } = planFor('A1', null, settings);
		expect(Object.values(exercises).reduce((sum, number) => sum + number)).toBe(7);
		expect(exercises).not.toHaveProperty('spot');
	});

	it('leaves out what they do not want, but always asks something', () => {
		const unwantedKinds = ['missing', 'dictation', 'reply', 'details', 'spot', 'question'];
		const { exercises } = planFor('B1', null, { ...settings, unwantedKinds });
		expect(exercises).toEqual({ question: 4 });
	});

	it('is one kind when they choose one, after a question about the whole', () => {
		const five = { ...settings, roundLength: 5 };
		expect(planFor('B1', 'dictation', five).exercises).toEqual({ question: 1, dictation: 3 });
		expect(planFor('A1', 'details', five).exercises).toEqual({ question: 1, details: 1 });
		expect(planFor('A1', 'question', five).exercises).toEqual({ question: 4 });
	});

	it('is nothing when they only want to listen', () => {
		expect(planFor('B1', 'none', settings)).toMatchObject({ exercises: {}, isMix: false });
	});
});
