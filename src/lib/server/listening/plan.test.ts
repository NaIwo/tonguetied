import { describe, expect, it } from 'vitest';
import { countOf, lengthFor, minutesSaid, planFor } from './plan.ts';

const settings = { roundLength: 12, unwantedKinds: [], answerMode: 'type' } as const;

describe('a recording for somebody in the first topics', () => {
	const at = (grown: number, isNew = grown < 0.5) => planFor('A1', null, settings, 1, { isNew, grown });

	it('is a few short lines, and grows to what the level allows', () => {
		const first = at(0);
		expect(first.lines).toBeGreaterThanOrEqual(6);
		expect(first.lines).toBeLessThanOrEqual(8);
		expect(first.words / first.lines).toBeLessThanOrEqual(6);
		const words = [0, 0.3, 0.6, 1].map((grown) => at(grown).words);
		expect(words).toEqual(words.toSorted((a, b) => a - b));
		expect(at(1)).toEqual(planFor('A1', null, settings, 1));
	});

	it('has only easy questions, and no more than there is to ask', () => {
		const { exercises } = at(0);
		expect(countOf(at(0))).toBeLessThanOrEqual(6);
		for (const kind of ['details', 'spot', 'reply']) expect(exercises).not.toHaveProperty(kind);
		// Even if that is what they have asked for.
		const spot = planFor('A1', 'spot', settings, 1, { isNew: true, grown: 0 });
		expect(spot.exercises).toEqual(exercises);
		expect(planFor('A1', 'none', settings, 1, { isNew: true, grown: 0 }).exercises).toEqual({});
	});
});

it('says how long it is by what is said', () => {
	const lines = (count: number) => Array(count).fill({ text: 'Hola, ¿qué tal estás hoy?' });
	expect([1, 18, 40].map((count) => minutesSaid(lines(count), 'A1'))).toEqual([1, 1, 2]);
});

describe('what is asked about a recording', () => {
	it('is a mix that starts with what it is about', () => {
		const { exercises, words } = planFor('A2', null, { ...settings, roundLength: 8 });
		expect(Object.keys(exercises)[0]).toBe('question');
		expect(countOf(planFor('A2', null, { ...settings, roundLength: 8 }))).toBe(8);
		expect(exercises).toMatchObject({ missing: 1, dictation: 1, reply: 1, details: 1, spot: 1 });
		expect(words).toBeLessThan(planFor('B2', null, settings).words);
	});

	it('has no form to fill in for those who would rather choose, unless they ask for one', () => {
		const choose = { ...settings, answerMode: 'choose' } as const;
		expect(planFor('A2', null, choose).exercises).not.toHaveProperty('details');
		expect(planFor('A2', 'details', choose).exercises).toHaveProperty('details');
	});

	it('is not more than a short recording has to offer', () => {
		const short = planFor('A1', null, settings, 1);
		expect(countOf(short)).toBe(8);
		expect(short.exercises).not.toHaveProperty('spot');
		const long = planFor('A1', null, settings, 4);
		expect(long.words).toBe(4 * short.words);
		expect(countOf(long)).toBeGreaterThan(8);
	});

	it('is as long as the last one, or as their level can take', () => {
		expect([lengthFor('A1', 4), lengthFor('A1', 0), lengthFor('C1', 0), lengthFor('A1', 9)]).toEqual([4, 1, 2, 1]);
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
