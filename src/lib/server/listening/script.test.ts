import { describe, expect, it } from 'vitest';
import { check } from '../../exercises/check.ts';
import type { Exercise } from '../../exercises/types.ts';
import { readScript } from './script.ts';

const HEAD = {
	title: 'Una mesa',
	situation: 'Somebody calls a restaurant.',
	form: 'conversation',
	speakers: [
		{ name: 'Luis', voice: 'man' },
		{ name: 'Ana', voice: 'woman' }
	]
};
const SAID: [string, string, string?][] = [
	['Luis', 'Restaurante Sol, buenas tardes.'],
	['Ana', 'Hola, quería una mesa para 4.', 'Hola, quería una mesa para cuatro.'],
	['Luis', '¿A qué hora?'],
	['Ana', 'A las nueve, y cerca de la ventana.'],
	['Luis', 'Claro, no hay ningún problema.'],
	['Luis', '¿Algo más?']
];
const LINES = SAID.map(([who, text, spoken], index) => ({
	...{ n: index + 1, who, text, meaning: 'x' },
	...(spoken && { spoken })
}));

const read = (parts: unknown[], isSameLanguage = false) =>
	readScript(parts.map((part) => JSON.stringify(part)).join('\n'), { cans: 2, isSameLanguage });
const exercise = (written: object, isSameLanguage = false) =>
	read([HEAD, ...LINES, written], isSameLanguage).exercises[0] ?? null;
const only = <K extends Exercise['kind']>(kind: K, written: object) => {
	const found = exercise(written);
	if (found?.kind !== kind) throw new Error(`Not ${kind}: ${JSON.stringify(found)}`);
	return found as Extract<Exercise, { kind: K }>;
};

describe('a script', () => {
	it('is read line by line, with a voice for everybody', () => {
		const { title, form, lines, isTold } = read([HEAD, ...LINES]);
		expect({ title, form, isTold }).toEqual({ title: 'Una mesa', form: 'conversation', isTold: false });
		expect(lines).toHaveLength(6);
		expect(lines[0]).toMatchObject({ speaker: 'Luis', voice: 'man', spoken: '' });
		expect(lines[1]).toMatchObject({ voice: 'woman', spoken: 'Hola, quería una mesa para cuatro.' });
	});

	it('gives two women different voices', () => {
		const speakers = [
			{ name: 'Eva', voice: 'woman' },
			{ name: 'Ana', voice: 'woman' }
		];
		const { lines } = read([{ ...HEAD, speakers }, { n: 1, who: 'Eva', text: 'Hola.' }, ...LINES]);
		expect(new Set(lines.map(({ voice }) => voice))).toEqual(new Set(['woman', 'other-woman']));
	});

	it('does not take the line itself for what it means or how it is read', () => {
		const same = { n: 1, who: 'Ana', text: 'Hola.', spoken: 'Hola.', meaning: 'Hola.' };
		expect(read([HEAD, same]).lines[0]).toMatchObject({ spoken: '', meaning: '' });
	});

	it('leaves out what is not said, and what is no line at all', () => {
		const written = [
			JSON.stringify(HEAD),
			'Here it is:',
			'{"n":1,"who":"Ana","text":"(suspira) Hola, *ríe* Luis."}',
			'{"n":2,"who":"Ana","text":"[música]"}',
			'null',
			'{"n":3,"who":"Ana","te'
		].join('\n');
		const { lines } = readScript(written, { cans: 0, isSameLanguage: false });
		expect(lines.map(({ text }) => text)).toEqual(['Hola, Luis.']);
	});
});

describe('exercises about a script', () => {
	const question = {
		question: 'What does Ana want?',
		right: 'A table',
		wrong: [
			['A menu', 'She did not ask'],
			['A job', 'She did not ask']
		],
		line: 2,
		can: 2
	};

	it('come in a sensible order, whatever the order they were written in', () => {
		const reply = { ...question, question: undefined, reply: 6, situation: 'You are Ana.', why: 'x' };
		const { exercises } = read([HEAD, ...LINES, reply, { dictation: 5 }, question]);
		expect(exercises.map(({ kind }) => kind)).toEqual(['question', 'dictation', 'reply']);
	});

	it('know the line and the can-do they are about', () => {
		expect(only('question', question)).toMatchObject({ line: 1, target: { can: 1 } });
		expect(only('question', { ...question, can: 7 }).target).toEqual({ name: '' });
	});

	it('are left out when an answer is there twice or the line is not', () => {
		const twice = [
			['a table.', 'x'],
			['A job', 'x']
		];
		expect(exercise({ ...question, wrong: twice })).toBeNull();
		expect(exercise({ ...question, line: 9 })).toBeNull();
		expect(exercise({ ...question, wrong: question.wrong.slice(1) })).toBeNull();
	});

	it('are left out when a word that was heard gives them away', () => {
		const inSpanish = {
			...{ question: '¿Qué quiere Ana?', right: 'Una mesa', line: 2 },
			wrong: [
				['Un trabajo', 'x'],
				['Un taxi', 'x']
			]
		};
		expect(exercise(inSpanish, true)).toBeNull();
		const fair = { ...inSpanish, wrong: [['La ventana', 'x'], ['Un taxi', 'x']] };
		expect(exercise(fair, true)).toMatchObject({ kind: 'question' });
	});

	it('have gaps for the words, and what sounds like them', () => {
		const missing = only('missing', {
			...{ missing: 4, words: ['nueve', 'cerca', 'ventana'], decoys: ['nuevo', 'las'] }
		});
		expect(missing.gaps).toEqual([2, 4, 7]);
		// "las" is in the line, so it would fit somewhere.
		expect(missing.options.toSorted()).toEqual(['cerca', 'nueve', 'nuevo', 'ventana']);
		expect(check(missing, 'nueve\ncerca\nventana', { language: 'es', strictAccents: true }).result).toBe('right');
		expect(exercise({ missing: 2, words: ['mesa'], decoys: ['misa'] })).toBeNull();
		expect(exercise({ missing: 4, words: ['taxi'], decoys: ['misa'] })).toBeNull();
	});

	it('take another line for a dictation that cannot be written down', () => {
		expect(only('dictation', { dictation: 5 })).toMatchObject({ line: 4 });
		expect(only('dictation', { dictation: 2, also: ['x x x x x x'] })).toMatchObject({
			...{ line: 3, accepted: ['A las nueve, y cerca de la ventana.'] }
		});
	});

	it('use a line only once', () => {
		const { exercises } = read([
			...[HEAD, ...LINES, { missing: 5, words: ['problema'], decoys: ['poema'] }],
			...[{ dictation: 5 }, { spot: 5, shown: 'Claro, no hay ningún sitio.' }]
		]);
		expect(exercises.map((one) => 'line' in one && one.line)).toEqual([4, 3]);
	});

	it('find the changed words themselves', () => {
		const spot = only('spot', { spot: 4, shown: 'A las siete, y lejos de la ventana.' });
		expect(spot).toMatchObject({ changed: [2, 4], said: ['nueve', 'cerca'] });
		expect(check(spot, '2\n4', { language: 'es', strictAccents: true }).result).toBe('right');
		expect(exercise({ spot: 4, shown: 'A las nueve y media, cerca de la ventana.' })).toBeNull();
		expect(exercise({ spot: 4, shown: 'A las nueve, y cerca de la ventana.' })).toBeNull();
	});

	it('only ask to note down what is said in the line', () => {
		const details = [
			['Time', 4, ['9', 'nueve']],
			['People', 2, ['4', 'cuatro']],
			['Street', 5, ['Calle Mayor']]
		];
		expect(only('details', { details }).fields.map(({ label }) => label)).toEqual(['Time', 'People']);
		expect(exercise({ details: details.slice(1) })).toBeNull();
	});

	it('ask for a reply only to what was said last', () => {
		const reply = { ...question, situation: 'You are Ana.', why: 'x' };
		expect(exercise({ ...reply, question: undefined, reply: 6 })).toMatchObject({ line: 5, lines: [] });
		expect(exercise({ ...reply, question: undefined, reply: 3 })).toBeNull();
	});
});
