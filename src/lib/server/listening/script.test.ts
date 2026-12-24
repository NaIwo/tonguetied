import { describe, expect, it } from 'vitest';
import { check } from '../../exercises/check.ts';
import type { Exercise } from '../../exercises/types.ts';
import type { Line } from '../../listening.ts';
import type { Plan } from './plan.ts';
import { complete, readScript } from './script.ts';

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

const read = (parts: unknown[]) =>
	readScript(parts.map((part) => JSON.stringify(part)).join('\n'), { cans: 2 });
const exercise = (written: object) => read([HEAD, ...LINES, written]).exercises[0] ?? null;
const questions = (written: object, lines: object[] = LINES) =>
	read([HEAD, ...lines, written]).questions[0] ?? [];
const plan = (exercises: Plan['exercises']): Plan => ({
	...{ words: 70, lines: 10, leastWords: 4, exercises, isMix: true }
});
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

	it('says how a line is said, if a voice could do that', () => {
		const tones = ['Annoyed', '[sighs]', 'he slams the door loudly', 7, ''];
		const { lines } = read([HEAD, ...LINES.slice(0, 5).map((line, index) => ({ ...line, tone: tones[index] }))]);
		expect(lines.map(({ tone }) => tone)).toEqual(['annoyed', 'sighs', undefined, undefined, undefined]);
		expect(JSON.stringify(lines.map(({ text }) => text))).not.toMatch(/annoyed|sighs/i);
	});

	it('gives two women different voices', () => {
		const speakers = [
			{ name: 'Eva', voice: 'woman' },
			{ name: 'Ana', voice: 'woman' }
		];
		const said = ['Eva', 'Ana'].map((who, index) => ({ n: index + 1, who, text: 'Hola.' }));
		const { lines } = read([{ ...HEAD, speakers }, ...said]);
		expect(lines.map(({ voice }) => voice)).toEqual(['woman', 'other-woman']);
	});

	it('never lets one person say what another one answers', () => {
		const alone = { ...HEAD, speakers: [{ name: 'Ana', voice: 'woman' }] };
		const said = ['Ana', 'Luis', 'Ana', 'Luis'].map((who, index) => ({ n: index + 1, who, text: 'Hola.' }));
		expect(read([alone, ...said]).lines.map(({ speaker, voice }) => [speaker, voice])).toEqual([
			...[['Ana', 'woman'], ['Luis', 'man'], ['Ana', 'woman'], ['Luis', 'man']]
		]);
	});

	it('knows somebody by a part of their name', () => {
		const speakers = [
			{ name: 'Señora Ruiz', voice: 'woman' },
			{ name: 'Luis Gil', voice: 'man' }
		];
		const said = ['Ruiz', 'Luis', ''].map((who, index) => ({ n: index + 1, who, text: 'Hola.' }));
		const { lines } = read([{ ...HEAD, speakers }, ...said]);
		expect(lines.map(({ speaker }) => speaker)).toEqual(['Señora Ruiz', 'Luis Gil', 'Señora Ruiz']);
	});

	it('lets a third person speak as themselves', () => {
		const speakers = [...HEAD.speakers, { name: 'Eva', voice: 'woman' }];
		const { lines } = read([{ ...HEAD, speakers }, { n: 1, who: 'Eva', text: 'Soy Eva.' }]);
		expect(lines[0]).toMatchObject({ speaker: 'Eva', voice: 'other-woman' });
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
		const { lines } = readScript(written, { cans: 0 });
		expect(lines.map(({ text }) => text)).toEqual(['Hola, Luis.']);
	});
});

describe('exercises about a script', () => {
	const wish = {
		three: ['A table', 'A menu', 'A job'],
		why: ['Ana asks for it', 'She has one', 'Luis has one'],
		ask: [['What does Ana want?', 1, 2], ['What has Ana got?', 2, 4], ['What has Luis got?', 3, 1]],
		can: 2
	};
	const choice = { situation: 'You are Ana.', right: 'No.', wrong: [['A menu', 'x'], ['A job', 'x']] };

	it('are questions with the same answers, each with another one that is right', () => {
		const read = questions(wish);
		expect(read.map(({ line, target }) => [line, target.can])).toEqual([[1, 1], [3, 1], [0, 1]]);
		expect(read.map(({ options }) => options.find(({ wrong }) => !wrong)?.text)).toEqual(wish.three);
		expect(read[0]?.options.find(({ text }) => text === 'A job')?.wrong).toBe('Luis has one');
		expect(questions({ ...wish, can: 7 })[0]?.target).toEqual({ name: '' });
	});

	it('know which part to hear again, always with the answer', () => {
		const partOf = (part?: unknown) => questions({ ...wish, part }).map((one) => one.part);
		expect(partOf([2, 3])).toEqual([[1, 2], [1, 3], [0, 2]]);
		for (const nothing of [undefined, 'x', [], [2], [3, 2], [2, 99]])
			expect(partOf(nothing)).toEqual([undefined, undefined, undefined]);
	});

	it('leave out a question whose answer or line is not there', () => {
		const ask = [['What?', 4, 2], ['What?', 1, 9], ['', 1, 2], 'x', ['What does Ana want?', 1, 2]];
		expect(questions({ ...wish, ask })).toHaveLength(1);
		expect(questions({ ...wish, three: ['A table', 'a table.', 'A job'] })).toEqual([]);
		expect(questions({ ...wish, three: wish.three.slice(1) })).toEqual([]);
		expect(questions({ ...wish, ask: 'x' })).toEqual([]);
	});

	it('leave out a question that is answered by how the answers look', () => {
		const three = ['A table near the window for four people', 'A menu', 'A job'];
		expect(questions({ ...wish, three }).map(({ question }) => question)).not.toContain('What does Ana want?');
		expect(questions({ ...wish, three: ['At 9:00', 'Near the window', 'On Friday'] })).toEqual([]);
	});

	it('leave out a question when only the right answer was heard', () => {
		const ask = [['¿Qué quiere Ana?', 1, 2]];
		expect(questions({ ...wish, ask, three: ['Una mesa', 'Un trabajo', 'Un taxi'] })).toEqual([]);
		expect(questions({ ...wish, ask, three: ['Una mesa', 'La ventana', 'Un problema'] })).toHaveLength(1);
		// What was said is known in their own language too.
		const lines = LINES.map((line) => (line.n === 2 ? { ...line, meaning: 'I would like a table' } : line));
		expect(questions({ ...wish, ask: [['What does Ana want?', 1, 2]] }, lines)).toEqual([]);
	});

	it('leave out a question with an answer that nobody mentions', () => {
		const three = ['Near the window', 'Near the garden', 'Near the kitchen'];
		const lines = [
			...LINES,
			{ n: 7, who: 'Ana', text: 'Gracias.', meaning: 'A table near the window, not the kitchen' }
		];
		expect(questions({ ...wish, three }, lines)).toEqual([]);
		expect(questions({ ...wish, three: ['Window', 'Kitchen', 'Table'] }, lines)).not.toEqual([]);
		// A name or a short word is no reason.
		expect(questions({ ...wish, three: ['Ana', 'Luis', 'Kitchen'] }, lines)).not.toEqual([]);
	});

	it('ask one question of each three, and none that helps with another', () => {
		const asked = (parts: object[], count = 3) =>
			complete(read([HEAD, ...LINES, ...parts]), plan({ question: count })).flatMap((one) =>
				one.kind === 'question' ? [one.question] : []
			);
		expect(asked([wish])).toHaveLength(1);
		const again = { ...wish, three: ['A menu', 'A job', 'A taxi'], ask: [['What is dropped?', 3, 5]] };
		expect(asked([wish, again])).toHaveLength(1);
		const place = {
			three: ['Near the door', 'Near the kitchen', 'Near the window'],
			why: ['x', 'x', 'x'],
			ask: [['Where is it?', 3, 4]]
		};
		expect(asked([wish, place])).toHaveLength(2);
		expect(asked([wish, place], 1)).toHaveLength(1);
		const telling = { ...place, ask: [['Where is the table?', 3, 4]] };
		expect(asked([{ ...wish, ask: wish.ask.slice(0, 1) }, telling])).toEqual(['What does Ana want?']);
	});

	it('come in a sensible order, whatever the order they were written in', () => {
		const script = read([HEAD, ...LINES, { ...choice, reply: 6, why: 'x' }, { dictation: 5 }, wish]);
		const made = complete(script, plan({ question: 1, dictation: 1, reply: 1 }));
		expect(made.map(({ kind }) => kind)).toEqual(['question', 'dictation', 'reply']);
	});

	it('are made from the script where some are missing', () => {
		const more = [...LINES, { n: 7, who: 'Ana', text: 'No, gracias, hasta la noche.', meaning: 'x' }];
		const script = read([HEAD, ...more, { dictation: 5 }]);
		const made = complete(script, plan({ question: 1, missing: 1, dictation: 1 }));
		// The other lines are too short, have digits, or are the first or the last one.
		expect(made.map((one) => 'line' in one && one.line).toSorted()).toEqual([3, 4]);
		for (const one of made)
			if (one.kind === 'missing') expect(one.options.length).toBeGreaterThan(one.gaps.length);
		expect(complete(script, plan({ question: 3 }))).toEqual([]);
		// Nobody writes down what they have never been shown.
		const { lines } = script;
		const isNew = ({ text }: Line) => text === lines[4]!.text;
		const known = complete(script, plan({ question: 1, missing: 1, dictation: 1 }), isNew);
		expect(known.map((one) => 'line' in one && one.line)).toEqual([3]);
		// Unless next to nothing would be left to ask about. Then they pick a word of it, as they have seen the line.
		expect(complete(script, plan({ missing: 2 }), () => true).map(({ kind }) => kind)).toEqual(['missing']);
		expect(complete(script, plan({ dictation: 2 }), () => true)).toEqual([]);
	});

	it('are not more than was asked for', () => {
		const script = read([HEAD, ...LINES, { dictation: 4 }, { dictation: 5 }]);
		expect(complete(script, plan({ dictation: 1 }))).toHaveLength(1);
		expect(complete(script, plan({ missing: 0 }))).toEqual([]);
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

	it('have the words of a dictation to pick from, which do not tell their order', () => {
		const dictation = only('dictation', { dictation: 4 });
		const words = ['a', 'cerca', 'de', 'la', 'las', 'nueve', 'ventana', 'y'];
		expect(dictation.tiles).toEqual(expect.arrayContaining(words));
		expect(dictation.tiles?.length).toBeGreaterThan(words.length);
		const answer = 'a las nueve y cerca de la ventana';
		expect(check(dictation, answer, { language: 'es', strictAccents: true }).result).toBe('right');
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
		const reply = { ...choice, why: 'x' };
		expect(exercise({ ...reply, reply: 6 })).toMatchObject({ line: 5, lines: [] });
		expect(exercise({ ...reply, reply: 3 })).toBeNull();
	});
});
