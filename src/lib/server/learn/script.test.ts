import { expect, it } from 'vitest';
import type { Exercise } from '../../exercises/types.ts';
import { readGuide } from './script.ts';

const HELLO = { is: 'phrase', text: '¡Hola!', means: 'Cześć!', when: 'To anybody.', can: 1 };
const BYE = { is: 'phrase', text: '¡Adiós!', means: 'Do widzenia!', when: 'When you leave.', can: 1 };
const NAME = { is: 'phrase', text: 'Me llamo Ana.', means: 'Nazywam się Ana.', when: 'Put in your name.', can: 2 };
const ASK = { is: 'phrase', text: '¿Cómo te llamas?', means: 'Jak masz na imię?', when: 'To a friend.', can: 2 };
const RULE = {
	...{ is: 'rule', title: 'I or you', text: 'The ending says who: **me llamo**, **te llamas**.' },
	...{ table: [['Who', 'Form'], ['ja', '**me llamo**'], ['ty', '**te llamas**']], examples: [['Me llamo Ana.', 'Nazywam się Ana.']] },
	trap: 'Leave out **yo**.'
};
const TALK = { is: 'talk', where: 'You meet Luis.', with: 'Luis', voice: 'man' };
const LINES = [
	{ is: 'line', me: false, text: '¡Hola! ¿Cómo te llamas?', means: 'Cześć! Jak masz na imię?' },
	{ is: 'line', me: true, text: 'Me llamo Marek.', means: 'Nazywam się Marek.' }
];

const ASKER = { mode: 'choose', name: 'Marek', cans: 2 } as const;
const read = (objects: object[], known: string[] = [], language = 'es') =>
	readGuide(objects.map((one) => JSON.stringify(one)).join('\n'), { ...ASKER, language, known });
const kinds = (exercises: Exercise[]) => exercises.map(({ kind }) => kind);
const picks = (exercise: Exercise | undefined) => {
	if (!exercise || !('options' in exercise)) throw new Error('Nothing to pick');
	return exercise.options.map((one) => (typeof one === 'string' ? one : one.text)).sort();
};

it('shows phrases in groups, and asks about each group right after it', () => {
	const { stages, dropped } = read([
		{ is: 'plan', talk: ['¡Hola!'], phrases: ['¡Hola!'] },
		...[HELLO, BYE, { is: 'ask', ask: 'A friend comes in.', right: '¡Hola!', wrong: ['¡Adiós!'] }],
		...[NAME, ASK, { is: 'ask', ask: 'Say who you are.', right: 'Me llamo Ana.', wrong: ['¿Cómo te llamas?', '¡Adiós!'] }]
	]);
	expect(dropped).toBe(0);
	expect(stages.map(({ part }) => part)).toMatchObject([
		{ is: 'phrases', phrases: [{ text: '¡Hola!', means: 'Cześć!', when: 'To anybody.', can: 0 }, { can: 0 }] },
		{ is: 'phrases', phrases: [{ can: 1 }, { can: 1 }] }
	]);
	// The one that no situation asks for is asked for its meaning, and that comes first, as it is easier.
	const [first, second] = stages;
	expect(first!.exercises).toMatchObject([
		{ kind: 'question', isPhrase: true, question: '¡Adiós!', stage: 0, target: { name: '¡Adiós!', can: 0 } },
		{ kind: 'reply', situation: 'A friend comes in.', lines: [], stage: 0 }
	]);
	expect(first!.exercises[0]!.why).toBe('> **¡Adiós!** Do widzenia!\n\nWhen you leave.');
	expect(second!.exercises).toMatchObject([{ question: '¿Cómo te llamas?', stage: 1 }, { kind: 'reply', stage: 1 }]);
	expect(picks(first!.exercises[0])).toEqual(['Cześć!', 'Do widzenia!']);
	// Only what has been shown by then, and one of it is right.
	const reply = second!.exercises[1]!;
	expect(picks(reply)).toEqual(['Me llamo Ana.', '¡Adiós!', '¿Cómo te llamas?']);
	if (reply.kind !== 'reply') throw new Error('Not a reply');
	expect(reply.options.filter(({ wrong }) => !wrong).map(({ text }) => text)).toEqual(['Me llamo Ana.']);
	expect(reply.options.find(({ text }) => text === '¡Adiós!')?.wrong).toBe('**¡Adiós!** Do widzenia!');
});

it('drops every question with something that was not shown', () => {
	const { stages, dropped } = read([
		...[HELLO, BYE],
		// The phrase only comes later, and one that never comes.
		{ is: 'ask', ask: 'Say who you are.', right: 'Me llamo Ana.', wrong: ['¡Adiós!'] },
		{ is: 'ask', ask: 'You are thirsty.', right: '¡Hola!', wrong: ['Quiero agua.'] },
		...[NAME, ASK, RULE],
		{ is: 'gap', sentence: '¿Cómo te ___?', means: 'Jak masz na imię?', right: 'llamas', wrong: ['llamo'], why: 'You.' },
		{ is: 'gap', sentence: 'Él se ___ Luis.', means: 'On nazywa się Luis.', right: 'llama', wrong: ['llamas'], why: 'He.' },
		{ is: 'build', means: 'Nazywam się Ana.', right: 'Me llamo Ana.', why: 'First me.' },
		{ is: 'build', means: 'Chcę wody.', right: 'Quiero un agua.', why: 'No.' },
		// Nobody can know which of the two comes first.
		{ is: 'build', means: 'Cześć! Nazywam się Ana.', right: '¡Hola! Me llamo Ana.', why: 'No.' }
	]);
	expect(dropped).toBe(5);
	// Nothing was asked in between, so the four phrases are one group.
	expect(stages.map(({ part }) => part.is)).toEqual(['phrases', 'rule']);
	// What could not be asked for in a situation is asked for its meaning.
	expect(kinds(stages[0]!.exercises)).toEqual(['question', 'question', 'question', 'question']);
	expect(stages[1]!.exercises).toMatchObject([
		{ kind: 'gap', before: '¿Cómo te ', after: '?', meaning: 'Jak masz na imię?', accepted: ['llamas'], stage: 1 },
		{ kind: 'build', meaning: 'Nazywam się Ana.', stage: 1 }
	]);
	expect(picks(stages[1]!.exercises[0])).toEqual(['llamas', 'llamo']);
});

it('leaves out a wrong answer that nobody has seen, and the question with it if none is left', () => {
	const gap = { is: 'gap', sentence: '¿Cómo te ___?', means: 'Jak masz na imię?', right: 'llamas', why: 'You.' };
	const { stages, dropped } = read([NAME, ASK, RULE, { ...gap, wrong: ['llamo', 'llamáis'] }, { ...gap, wrong: ['llamáis'] }]);
	expect(dropped).toBe(1);
	expect(picks(stages[1]!.exercises[0])).toEqual(['llamas', 'llamo']);
});

it('keeps the rule with its table, or without one that does not add up', () => {
	const ruleOf = (rule: object) => {
		const part = read([HELLO, BYE, rule]).stages[1]?.part;
		return part?.is === 'rule' ? part.rule : null;
	};
	expect(ruleOf(RULE)).toEqual({
		...{ title: 'I or you', text: RULE.text, table: RULE.table, trap: 'Leave out **yo**.' },
		examples: [{ text: 'Me llamo Ana.', means: 'Nazywam się Ana.' }]
	});
	// What only repeats the table is no example, and no sentence ends twice.
	const tidy = { context: 'A friend asks: **¿Qué tal?**.', table: [['Who', 'Form'], ['ja', '**Me llamo Ana.**']], text: 'Say **me llamo.**.' };
	expect(ruleOf({ ...RULE, ...tidy })).toMatchObject({ context: 'A friend asks: **¿Qué tal?**', text: 'Say **me llamo.**', examples: [], table: [['Who', 'Form'], ['ja', '**Me llamo Ana**']] });
	expect(ruleOf({ ...RULE, table: [['Who', 'Form'], ['ja']] })?.table).toEqual([]);
	expect(ruleOf({ ...RULE, table: [['Who', 'Form']] })?.table).toEqual([]);
	expect(ruleOf({ ...RULE, table: 'none', examples: 'none', trap: null })).toMatchObject({ table: [], examples: [], trap: '' });
	expect(ruleOf({ ...RULE, text: '' })).toBeNull();
});

it('ends with a talk, and has them put it together', () => {
	const { stages, dropped, unshown } = read([
		...[HELLO, BYE, NAME, ASK, RULE, TALK, ...LINES],
		{ is: 'next', line: 2, wrong: ['¡Adiós!', '¿Cómo te llamas?'] },
		// Not one of their lines, and one that does not exist.
		{ is: 'next', line: 1, wrong: ['¡Adiós!'] },
		{ is: 'next', line: 7, wrong: ['¡Adiós!'] }
	]);
	const talk = stages.at(-1)!;
	expect([dropped, unshown]).toEqual([2, []]);
	expect(talk.part).toEqual({
		...{ is: 'talk', where: 'You meet Luis.', you: 'Marek', voice: 'man' },
		lines: LINES.map(({ me, text, means }) => ({ who: me ? 'Marek' : 'Luis', text, means }))
	});
	expect(talk.exercises).toMatchObject([
		{ kind: 'reply', situation: 'You meet Luis.', lines: [{ speaker: 'Luis', text: '¡Hola! ¿Cómo te llamas?' }] }
	]);
	expect(picks(talk.exercises[0])).toEqual(['Me llamo Marek.', '¡Adiós!', '¿Cómo te llamas?']);
});

it('says which words of the talk are new, and leaves out one that nobody could follow', () => {
	const strange = { is: 'line', me: false, text: 'Quiero un café con leche.', means: 'Chcę kawę z mlekiem.' };
	const near = read([HELLO, BYE, NAME, ASK, RULE, TALK, ...LINES, { ...strange, text: '¡Gracias!' }]);
	expect(near.unshown).toEqual(['gracias']);
	expect(near.stages.at(-1)!.part.is).toBe('talk');
	const far = read([HELLO, BYE, NAME, ASK, RULE, TALK, ...LINES, strange]);
	expect(far.unshown).toEqual(['quiero', 'un', 'café', 'con', 'leche']);
	expect(far.stages.at(-1)!.part.is).toBe('rule');
	// Asked for another one, that one is taken. A second one of its own accord is not.
	const again = [HELLO, BYE, NAME, ASK, RULE, TALK, ...LINES, strange, { ...TALK, with: 'Eva' }, ...LINES];
	expect(read(again)).toMatchObject({ unshown: [], stages: [{}, {}, { part: { is: 'talk', lines: [{ who: 'Eva' }, {}] } }] });
	// What was only in the first one still counts as not shown.
	expect(read([...again, strange]).unshown).toHaveLength(5);
	const twice = read([HELLO, BYE, NAME, ASK, RULE, TALK, ...LINES, { ...TALK, with: 'Eva' }]);
	expect(twice.stages.at(-1)!.part).toMatchObject({ is: 'talk', lines: [{ who: 'Luis' }, {}] });
	// They know it from an earlier topic.
	expect(read([HELLO, BYE, RULE, TALK, ...LINES, strange], ['Quiero un café con leche.', '¿Cómo te llamas?']).unshown).toEqual([]);
	// Nobody asks what they have been asked a moment ago.
	expect(read([HELLO, BYE, NAME, ASK, RULE, TALK, ...LINES, { ...LINES[0]!, me: true }]).stages.at(-1)!.part.is).toBe('rule');
	expect(read([HELLO, BYE, NAME, ASK, RULE, TALK, ...LINES, { ...LINES[0]!, me: true }, TALK, ...LINES]).stages.at(-1)!.part.is).toBe('talk');
	// One line is no talk.
	expect(read([HELLO, BYE, NAME, ASK, RULE, TALK, LINES[0]!]).stages.at(-1)!.part.is).toBe('rule');
});

it('takes a name for what it is, though not in German, where every noun looks like one', () => {
	const line = { is: 'line', me: true, text: 'Me llamo Zofia.', means: 'Nazywam się Zofia.' };
	expect(read([NAME, ASK, RULE, TALK, line, line]).unshown).toEqual([]);
	const german = [{ ...HELLO, text: 'Hallo!' }, { ...NAME, text: 'Ich heiße Ana.' }, RULE, TALK];
	const table = { ...line, text: 'Ich heiße Tisch.' };
	expect(read([...german, table, table], [], 'de').unshown).toEqual(['tisch']);
});

it('does not ask what two phrases mean that mean the same', () => {
	const { stages } = read([HELLO, { ...BYE, text: '¡Buenas!', means: 'Cześć' }, { ...NAME }]);
	const [first] = stages[0]!.exercises;
	expect(picks(first)).toEqual(['Cześć!', 'Nazywam się Ana.']);
	// With nothing to tell it from there is no question.
	expect(read([HELLO]).stages).toMatchObject([{ exercises: [] }]);
});

it('copes with whatever else is written', () => {
	const { stages } = read([
		{ is: 'phrase', text: '…', means: 'nic', when: '' },
		{ is: 'phrase', text: '¡Hola!' },
		{ is: 'phrase', text: 5, means: ['a'] },
		{ is: 'constructor' },
		...[LINES[0]!, TALK, { is: 'next' }, { is: 'ask' }, { is: 'gap' }, { is: 'build' }, HELLO, HELLO, BYE]
	]);
	expect(stages).toMatchObject([{ part: { phrases: [{ text: '¡Hola!' }, { text: '¡Adiós!' }] } }]);
	expect(readGuide('I would rather not.', { ...ASKER, language: 'es', known: [] }).stages).toEqual([]);
});
