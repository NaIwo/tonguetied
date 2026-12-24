import { describe, expect, it } from 'vitest';
import type { AnswerMode, Exercise } from '../../exercises/types.ts';
import { answerOf, readExercise, readObjects } from './written.ts';

const base = { target: 'ser', why: 'Because.' };
const read = (written: object, mode: AnswerMode = 'choose', language = 'es') =>
	readExercise({ ...base, ...written }, mode, language, { cans: [], mistakes: [] });
const only = <K extends Exercise['kind']>(exercise: Exercise | null, kind: K) => {
	if (exercise?.kind !== kind) throw new Error(`Not a ${kind}`);
	return exercise as Extract<Exercise, { kind: K }>;
};

describe('finding the objects', () => {
	it('reads one for each line while the last is still being written', () => {
		expect(readObjects('{"a": 1}\n{"a": 2}\n{"a": ')).toEqual([{ a: 1 }, { a: 2 }]);
		expect(readObjects('{"a": "with } and \\" in')).toEqual([]);
	});

	it('does not mind a list, a code block or several lines', () => {
		expect(readObjects('Here:\n```json\n[{"a": {"b": "}"}},\n{\n"a": 2\n}]\n```')).toEqual([
			{ a: { b: '}' } },
			{ a: 2 }
		]);
	});

	it('goes on after one that is broken', () => {
		expect(readObjects('{"kind": "x, "a": 1}\n{"kind": "gap"}')).toEqual([{ kind: 'gap' }]);
		expect(readObjects('{"kind": "x", "a": {\n{"kind": "gap"}')).toEqual([{ kind: 'gap' }]);
		expect(readObjects('{a: 1}\n{"b": 1}')).toEqual([{ b: 1 }]);
	});
});

describe('gap', () => {
	const gap = { kind: 'gap', sentence: 'Yo ___ Ana.', meaning: 'I am Ana.', cue: 'ser' };

	it('puts the options together', () => {
		const { before, after, options, accepted } = only(
			read({ ...gap, right: ['soy', 'Soy'], wrong: ['es', 'eres', 'es', 'soy'] }),
			'gap'
		);
		expect([before, after]).toEqual(['Yo ', ' Ana.']);
		expect(accepted).toEqual(['soy']);
		expect(options.toSorted()).toEqual(['eres', 'es', 'soy']);
	});

	it.each([
		['no gap', { sentence: 'Yo soy Ana.' }],
		['two gaps', { sentence: 'Yo ___ Ana ___.' }],
		['nothing that is right', { right: [] }],
		['nothing that is wrong', { wrong: ['soy'] }],
		['the answer as a cue', { cue: 'soy' }],
		['the answer in the cue', { cue: 'ser: soy, es' }],
		['no words', { right: ['?'] }],
		['no reason', { why: '' }],
		['text that is not text', { right: [{}] }]
	])('leaves it out: %s', (_, wrong) => {
		expect(read({ ...gap, right: ['soy'], wrong: ['es'], ...wrong })).toBeNull();
	});
});

it('keeps the rule behind it with an example, and does without', () => {
	const gap = { kind: 'gap', sentence: 'Yo ___ Ana.', meaning: 'I am Ana.', right: ['soy'], wrong: ['es'] };
	const more = (written: object) => read({ ...gap, ...written })?.more;
	expect(more({ rule: 'Each person has a form.', example: ['Soy Eva.', 'I am Eva.'] })).toEqual({
		...{ rule: 'Each person has a form.', said: 'Soy Eva.', meaning: 'I am Eva.' }
	});
	expect(more({ rule: '', example: ['Soy Eva.', 'I am Eva.'] })).toMatchObject({ rule: '' });
	expect(read(gap)).not.toHaveProperty('more');
	expect(more({ rule: 'Each person has a form.' })).toBeUndefined();
	expect(more({ rule: 'x', example: ['Soy Eva.'] })).toBeUndefined();
	expect(more({ rule: 'x', example: 'Soy Eva.' })).toBeUndefined();
});

it('builds sentences from their own words only', () => {
	const build = { kind: 'build', meaning: 'Do you want a coffee?' };
	const right = ['¿Quieres un café?', 'un café quieres', 'quieres café', 'quieres un té'];
	const { tiles, accepted } = only(read({ ...build, right, extra: ['una', 'un', 'dos más'] }), 'build');
	expect(tiles.toSorted()).toEqual(['Quieres', 'café', 'un', 'una'].toSorted());
	expect(accepted).toEqual(['Quieres un café', 'un café quieres']);
	expect(read({ ...build, right: ['un café'], extra: [] })).toBeNull();
	for (let i = 0; i < 20; i++) {
		const { tiles } = only(read({ ...build, right: ['a b c'], extra: ['d'] }), 'build');
		expect(tiles.slice(0, 3)).not.toEqual(['a', 'b', 'c']);
	}
});

it('has no tile without a word, and cuts no number', () => {
	const build = { kind: 'build', meaning: 'x', extra: ['–', '…'] };
	const { accepted } = only(read({ ...build, right: ['El café – sale a las 8:30, ¿no?'] }), 'build');
	expect(accepted).toEqual(['El café sale a las 8:30 no']);
	const french = only(read({ ...build, right: ["L'eau « est » bonne."] }, 'choose', 'fr'), 'build');
	expect(french.tiles.toSorted()).toEqual(["L'eau", 'bonne', 'est']);
});

it('has no two replies that are the same', () => {
	const reply = { kind: 'reply', situation: 'In a bar', lines: [['Ana', '¿Qué tal?']], right: 'Bien.' };
	const wrong = [['Mal', 'no'], ['¡Mal!', 'no'], ['Son las tres.', 'no']];
	expect(only(read({ ...reply, wrong }), 'reply').options).toHaveLength(3);
	expect(read({ ...reply, wrong: wrong.slice(0, 2) })).toBeNull();
	expect(read({ ...reply, right: '...', wrong })).toBeNull();
});

it('needs a reason for every reply that is wrong', () => {
	const reply = { kind: 'reply', situation: 'In a bar', lines: [['Ana', '¿Qué tal?']], right: 'Bien.' };
	const wrong = [['Adiós.', 'She is just coming.'], ['Son las tres.', 'She did not ask.']];
	const { options } = only(read({ ...reply, wrong }), 'reply');
	expect(options.filter(({ wrong }) => !wrong)).toEqual([{ text: 'Bien.', wrong: '' }]);
	expect(read({ ...reply, wrong: [['Adiós.', ''], ['Son las tres.', 'x']] })).toBeNull();
	expect(read({ ...reply, lines: [], wrong })).toBeNull();
});

it('finds the wrong word in its sentence', () => {
	const fix = { kind: 'fix', sentence: 'Ana son, creo, mi hermana.', wrong: 'son', meaning: '' };
	const options = { right: ['es'], others: ['está', 'son'] };
	expect(only(read({ ...fix, ...options }), 'fix')).toMatchObject({ wrong: 1, accepted: ['es'] });
	expect(only(read({ ...fix, right: ['es'] }, 'type'), 'fix').options).toEqual([]);
	expect(read({ ...fix, right: ['es'] })).toBeNull();
	expect(read({ ...fix, ...options, wrong: 'soy' })).toBeNull();
	expect(read({ ...fix, ...options, right: ['son'] })).toBeNull();
	expect(read({ ...fix, ...options, sentence: 'Ana son y Eva son.' })).toBeNull();
});

it('adds what it was before to the words of a changed sentence', () => {
	const change = { kind: 'change', source: 'Hablo con Ana.', instruction: 'Yesterday, he' };
	const { tiles } = only(read({ ...change, right: ['habló con Ana'] }), 'change');
	expect(tiles.toSorted()).toEqual(['Ana', 'con', 'hablo', 'habló'].toSorted());
	expect(only(read({ ...change, right: ['Habló con Ana.'] }, 'type'), 'change').tiles).toEqual([]);
	expect(read({ ...change, right: ['¿Hablo con Ana?'] })).toBeNull();
});

it('only asks for a word that every answer has', () => {
	const say = { kind: 'say', meaning: 'I am tired.', situation: '' };
	const right = ['Estoy cansada.', 'Hoy estoy cansada.'];
	expect(only(read({ ...say, right, use: 'estoy' }), 'say').use).toBe('estoy');
	expect(only(read({ ...say, right, use: 'hoy' }), 'say').use).toBe('');
});

it('keeps the word out of its clues', () => {
	const guess = { kind: 'guess', right: ['la cuenta'], wrong: ['la carta', 'el menú'] };
	expect(read({ ...guess, clues: ['Es de papel.', 'Se paga.'] })).not.toBeNull();
	expect(read({ ...guess, clues: ['Es de papel.', 'Pides la cuenta.'] })).toBeNull();
	expect(read({ ...guess, clues: ['Es de papel.'] })).toBeNull();
});

it('has a sentence for each word of a pair', () => {
	const pair = { kind: 'pair', words: ['ser', 'estar'] };
	expect(read({ ...pair, sentences: [['a ___', 0], ['b ___', 1]] })).not.toBeNull();
	expect(read({ ...pair, sentences: [['a ___', 0], ['b ___', 0]] })).toBeNull();
	expect(read({ ...pair, sentences: [['a ___', 0], ['b', 1]] })).toBeNull();
});

it('knows what the numbers stand for', () => {
	const numbers = { cans: [{ can: 0 }, { can: 2, unit: 'the-time' }], mistakes: [['a', 'b']] };
	const written = { ...base, kind: 'gap', sentence: 'Yo ___.', right: ['soy'], wrong: ['es'] };
	const target = (fields: object) =>
		readExercise({ ...written, ...fields }, 'type', 'es', numbers)?.target;
	expect(target({ can: 2, mistake: 1, word: 'ser' })).toEqual({
		...{ name: 'ser', can: 2, unit: 'the-time' },
		...{ mistakes: ['a', 'b'], word: 'ser' }
	});
	expect(target({ can: 7, mistake: 'x' })).toEqual({ name: 'ser' });
});

it.each([null, 3, 'gap', [], {}, { kind: 'constructor' }, { kind: 'dictation', line: 0 }])(
	'leaves out what is no exercise: %j',
	(written) => {
		const numbers = { cans: [], mistakes: [] };
		const withBase = written && typeof written === 'object' ? { ...base, ...written } : written;
		expect(readExercise(withBase, 'type', 'es', numbers)).toBeNull();
	}
);

it('says what the right answer is', () => {
	const gap = read({ kind: 'gap', sentence: 'Yo ___ Ana.', right: ['soy'], wrong: ['es'] });
	expect(gap && answerOf(gap)).toBe('Yo soy Ana.');
	const fix = read({ kind: 'fix', sentence: 'Ana son alta', wrong: 'son', right: ['es'] }, 'type');
	expect(fix && answerOf(fix)).toBe('Ana es alta');
});
