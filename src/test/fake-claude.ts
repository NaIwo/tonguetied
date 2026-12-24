#!/usr/bin/env node
// Stands in for Claude Code in tests: same options, same output, no account needed.
import { randomUUID } from 'node:crypto';
import { appendFileSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { text } from 'node:stream/consumers';
import { parseArgs } from 'node:util';

if (process.argv[2] === 'auth') await signIn(process.argv[3]);

/** Signed in, unless it is told to keep its sign-in in a folder where there is none yet. */
async function signIn(command?: string) {
	const folder = process.env.CLAUDE_CONFIG_DIR ?? '';
	const file = join(folder, 'signed-in');
	if (command === 'status') {
		const token = Boolean(process.env.CLAUDE_CODE_OAUTH_TOKEN);
		const loggedIn = token || !folder.includes('sign-in-test') || existsSync(file);
		console.log(JSON.stringify({ loggedIn }, null, 2));
		process.exit(loggedIn ? 0 : 1);
	}
	if (command === 'logout') {
		rmSync(file, { force: true });
		process.exit(0);
	}
	console.log("Opening browser to sign in…\nIf the browser didn't open, visit:");
	process.stdout.write('https://claude.ai/oauth/');
	await new Promise((resolve) => setTimeout(resolve, 50));
	process.stdout.write('authorize?state=x\nPaste code here if prompted > ');
	for await (const code of createInterface({ input: process.stdin })) {
		if (!code.includes('#')) {
			console.log("That doesn't look like the full code. Copy all of it, including the #.");
			continue;
		}
		if (code !== 'good#code') {
			console.error("Couldn't log in: That code wasn't accepted.");
			process.exit(1);
		}
		writeFileSync(file, '');
		process.exit(0);
	}
	process.exit(1);
}

const { values } = parseArgs({
	strict: false,
	options: {
		model: { type: 'string' },
		resume: { type: 'string' },
		'resume-session-at': { type: 'string' },
		'session-id': { type: 'string' },
		'json-schema': { type: 'string' },
		'system-prompt': { type: 'string' },
		tools: { type: 'string' },
		'input-format': { type: 'string' },
		'no-session-persistence': { type: 'boolean' }
	}
});
const options = values as Record<string, string | undefined>;
const input = await text(process.stdin);
type Part = { type: string; text?: string; source?: { media_type: string; data: string } };
const parts: Part[] =
	options['input-format'] === 'stream-json'
		? JSON.parse(input).message.content
		: [{ type: 'text', text: input }];
const prompt = parts.map(({ text = '' }) => text).join('');
/** What the files are and how they begin, as the real one would see them. */
const files = parts.flatMap(({ type, source }) =>
	source ? [`${type} ${source.media_type} ${Buffer.from(source.data, 'base64').toString('latin1', 0, 4)}`] : []
);
const session = options.resume ?? options['session-id'] ?? randomUUID();
/** Kept from the start, where a test has made the folder for it. */
const kept = join(process.env.CLAUDE_CONFIG_DIR ?? '', 'projects', process.cwd().replace(/[^a-zA-Z0-9]/g, '-'));
if (process.env.CLAUDE_CONFIG_DIR && !options['no-session-persistence'] && existsSync(kept))
	appendFileSync(join(kept, `${session}.jsonl`), `${JSON.stringify(input)}\n`);
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const LAYOUT = `Look:

| Person | Form | |
| --- | --- | --- |
| yo | **quiero** | chcę |
| nosotros | **queremos** | chcemy |

> **Quiero un café.** I want a coffee.

- one
- two`;

const USAGE = { input_tokens: 3, cache_creation_input_tokens: 5, cache_read_input_tokens: 7, output_tokens: 11 };
/** With what a search has taken, which is not in the other one. */
const MODELS = {
	opus: { inputTokens: 103, cacheCreationInputTokens: 5, cacheReadInputTokens: 7, outputTokens: 31 }
};
let hasSearched = false;
const print = (event: { type: string; [key: string]: unknown }) => {
	const used = { usage: USAGE, ...(hasSearched && { model_usage_since_last_result: MODELS }) };
	console.log(JSON.stringify({ ...event, ...(event.type === 'result' && used), session_id: session }));
};
const say = (part: string) =>
	print({
		type: 'stream_event',
		event: { type: 'content_block_delta', delta: { type: 'text_delta', text: part } }
	});
function fail(error: string, details: string) {
	print({ type: 'assistant', error, message: { content: [] } });
	print({ type: 'result', subtype: 'success', is_error: true, result: details });
	process.exit(1);
}

if (options.model === 'no-such-model') fail('model_not_found', 'There is an issue with the model');
if (options.model === 'signed-out') fail('authentication_failed', 'Not logged in');
if (options.model === 'crash') process.exit(3);
if (options.model === 'half-a-second') await wait(500);
if (options.model === 'some-seconds') await wait(5000);
if (options.model === 'slow') await wait(60_000);
// Starts to answer, and does not get far.
if (options.model === 'endless') {
	print({ type: 'stream_event', event: { type: 'message_start', message: { usage: { ...USAGE, output_tokens: 1 } } } });
	say('Well');
	await wait(60_000);
}
if (options.resume === '00000000-0000-4000-8000-000000000000') {
	const errors = [`No conversation found with session ID: ${options.resume}`];
	print({ type: 'result', subtype: 'error_during_execution', is_error: true, errors });
	process.exit(1);
}

if (options['resume-session-at'] === '00000000-0000-4000-8000-000000000000') {
	const errors = [`No message found with message.uuid of: ${options['resume-session-at']}`];
	print({ type: 'result', subtype: 'error_during_execution', is_error: true, errors });
	process.exit(1);
}

const schema = options['json-schema'] ?? '';
const system = options['system-prompt'] ?? '';
/** Can stop for some seconds after a number of parts. */
const write = (parts: string[], breakAfter = Infinity) => {
	print({ type: 'stream_event', event: { type: 'message_start' } });
	for (const [index, part] of parts.entries()) {
		if (index === breakAfter) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 4000);
		say(part);
	}
	print({ type: 'assistant', uuid: randomUUID(), message: { content: [] } });
	print({ type: 'result', is_error: false, result: parts.join('') });
};

/** The words this part of the prompt lists. */
const listed = (title: string) =>
	(prompt.split(`[${title}]\n`)[1]?.split('\n\n')[0] ?? '').split('\n').map((line) => line.slice(2));

function writeWords() {
	if (options.model === 'no-words') process.exit(3);
	const word = (term: string, more = {}) =>
		`${JSON.stringify({
			term,
			meaning: `meaning of ${term}`,
			kind: 'noun',
			topic: 'Things',
			example: `Aquí está ${term}.`,
			exampleMeaning: 'Here it is.',
			note: '',
			related: [],
			...(USUAL.includes(term) && { other: 'none' }),
			...more
		})}\n`;
	if (system.includes('has saved words and phrases')) {
		const forms: Record<string, string> = { manzanas: 'la manzana', casas: 'la casa', signos: '¿…?' };
		const saved = [...prompt.matchAll(/^(\d+)\. "(.*?)"/gm)].filter(([, , term]) => term !== 'xyzzy');
		if (prompt.includes('prosa')) return write(['Here are your words!']);
		// Stops in the middle of the second word.
		if (prompt.includes('"mitad"')) return write([word('la mitad', { number: 1 }), '{"number": 2, "te']);
		return write(
			saved.map(([, number, term = '']) => word(forms[term] ?? term, { number: Number(number) }))
		);
	}
	const count = Number(/\[How many words\]\n(\d+)/.exec(prompt)?.[1]);
	if (prompt.includes('[nothing new]')) return write(['']);
	if (prompt.includes('[prose]')) return write(['There are many words about this.']);
	const taken = listed('You have just written these; choose others');
	const terms = Array.from({ length: 200 }, (_, index) => `la palabra${index + 1}`);
	write([
		'not a word\n',
		...terms
			.filter((term) => !taken.includes(term))
			.slice(0, count)
			.map((term) => word(term))
	]);
}
/** What people say instead, with some that are of no use. */
const MIX_UPS: Record<string, string> = { perro: '**pero**, perro, перо, un pero', guitarra: 'guitara', rojo: 'roco' };
/** These mean the same everywhere. */
const USUAL = ['la manzana', 'el gato'];
/** What it knows, in an order that is a little wrong. */
const GLOSSES: Record<string, string> = {
	'se dio cuenta': 'darse cuenta | noticed',
	gato: 'el gato | cat',
	mira: 'mirar | to look | he looks',
	casas: 'la casa | house | plural'
};
/** Explains the words it knows, and one that is not there. */
function writeGlosses() {
	const body = prompt.split('[The text]\n')[1] ?? '';
	const lines = Object.entries(GLOSSES).flatMap(([text, rest]) =>
		body.includes(text) ? [`${text} | ${rest}\n`] : []
	);
	write([...lines, 'unicornio | el unicornio | unicorn\n', 'half a li']);
}
function lookUp() {
	const word = prompt.split('[The word]\n')[1]?.split('\n')[0] ?? '';
	const text = Object.keys(GLOSSES).find((one) => one.split(' ').includes(word));
	if (text) write([`${text} | ${GLOSSES[text]}${text === 'gato' ? ' | | none' : ''}`]);
	else write([word === 'Ana' ? 'It is a name.' : `${word} | base ${word} | meaning of ${word} | `]);
}
/** A short script, and one exercise of every kind that is asked for. */
function writeClip() {
	if (options.model === 'nothing') return write(['There is nothing to say.']);
	const tones: Record<number, string> = system.includes('"tone"') ? { 3: 'surprised', 5: '♪ music' } : {};
	const line = (n: number, who: string, text: string, spoken?: string) =>
		`${JSON.stringify({ n, who, text, tone: tones[n], ...(spoken && { spoken }), meaning: `meaning of line ${n}` })}\n`;
	const about = prompt.split('[What it should be about, in their words]\n')[1]?.split('\n')[0];
	const isAnother = prompt.includes('[What they have just heard]');
	const exercises: Record<string, object> = {
		question: {
			three: ['A table', 'A menu', 'The bill'],
			why: ['She calls for that', 'She has one', 'She has only arrived'],
			ask: [['What does Ana want?', 1, 2]],
			part: [1, 3],
			can: 1
		},
		details: { details: [['Time', 3, ['9', 'nueve']], ['People', 2, ['4', 'cuatro']]] },
		missing: { missing: 4, words: ['mesa', 'ventana'], decoys: ['misa', 'mesas'] },
		spot: { spot: 5, shown: 'Perfecto, y mi hermano viene más pronto.' },
		dictation: { dictation: 6, also: [] },
		reply: {
			reply: 7,
			situation: 'You are Ana.',
			right: 'Sí, gracias.',
			wrong: [['A las ocho.', 'It is at nine'], ['Soy Luis.', 'Luis is the waiter']],
			why: 'He asks whether that is all.',
			can: 1
		}
	};
	const wanted = (prompt.split('[Exercises]\n')[1] ?? '').split('\n')[0] ?? '';
	const asked = options.model === 'no-exercises' ? '' : wanted;
	const parts = [
		`${JSON.stringify({
			plot: 'x',
			title: isAnother ? 'Otra mesa' : 'Una mesa',
			situation: about ? `About ${about}` : 'Somebody calls a restaurant.',
			form: 'conversation',
			speakers: [{ name: 'Luis', voice: 'man' }, { name: 'Ana', voice: 'woman' }]
		})}\n`,
		line(1, 'Luis', 'Restaurante Sol, buenas tardes.'),
		line(2, 'Ana', 'Hola, quería una mesa para 4.', 'Hola, quería una mesa para cuatro.'),
		line(3, 'Luis', 'Muy bien. ¿A las 9?', 'Muy bien. ¿A las nueve?'),
		line(4, 'Ana', 'Sí, y una mesa cerca de la ventana.'),
		line(5, 'Ana', 'Perfecto, y mi hermano viene más tarde.'),
		line(6, 'Luis', 'Claro, no hay ningún problema.'),
		line(7, 'Luis', '¿Algo más, señora?'),
		'not a line\n',
		...Object.entries(exercises).flatMap(([kind, exercise]) =>
			asked.includes(`× ${kind === 'question' ? 'three' : kind}`) ? [`${JSON.stringify(exercise)}\n`] : []
		),
		// Beginners are asked about one line at a time.
		...(asked.includes('× question')
			? [`${JSON.stringify({ question: 'What does Ana want?', right: 'A table', wrong: [['A menu', 'She wants a table'], ['The bill', 'She wants a table']], line: 2 })}\n`]
			: [])
	];
	write(parts, about === 'slowly' ? 4 : undefined);
}
/** A guided lesson: two groups of phrases, a rule and a talk. */
function writeGuide() {
	const phrase = (text: string, means: string, when: string, can = 1) => ({ is: 'phrase', text, means, when, can });
	const lines = [
		{ is: 'plan', talk: ['¡Hola!', 'Me llamo Ana.'], phrases: ['¡Hola!'] },
		phrase('¡Hola!', 'Hello!', 'To anybody, at any time.'),
		phrase('¡Adiós!', 'Goodbye!', 'When you leave for longer.'),
		{ is: 'ask', ask: 'You run into a friend.', right: '¡Hola!', wrong: ['¡Adiós!'] },
		phrase('Me llamo Ana.', 'My name is Ana.', 'Put your own name at the end.', 2),
		phrase('¿Cómo te llamas?', 'What is your name?', 'To a friend.', 2),
		{ is: 'ask', ask: 'You tell somebody who you are.', right: 'Me llamo Ana.', wrong: ['¿Cómo te llamas?', '¡Adiós!'] },
		// Nobody has seen this word.
		{ is: 'ask', ask: 'You are thirsty.', right: 'Quiero agua.', wrong: ['¡Adiós!'] },
		{
			...{ is: 'rule', title: 'I or you', text: 'The ending says who: **me llamo** is about you, **te llamas** about the other one.' },
			table: [['Who', 'Form'], ['I', '**me llamo**'], ['you', '**te llamas**']],
			...{ examples: [['Me llamo Ana.', 'My name is Ana.']], trap: 'Leave out the word for "I".' }
		},
		{ is: 'gap', sentence: '¿Cómo te ___?', means: 'What is your name?', right: 'llamas', wrong: ['llamo'], why: '**llamas** is for you.' },
		{ is: 'build', means: 'My name is Ana.', right: 'Me llamo Ana.', why: '**me** comes first.' },
		{ is: 'talk', where: 'You meet Luis at a party.', with: 'Luis', voice: 'man' },
		{ is: 'line', me: false, text: '¡Hola! ¿Cómo te llamas?', means: 'Hello! What is your name?' },
		{ is: 'line', me: true, text: 'Me llamo Ana.', means: 'My name is Ana.' },
		{ is: 'line', me: false, text: 'Me llamo Luis. ¡Adiós!', means: 'My name is Luis. Goodbye!' },
		{ is: 'line', me: true, text: '¡Adiós!', means: 'Goodbye!' },
		{ is: 'next', line: 2, wrong: ['¿Cómo te llamas?', '¡Adiós!'] },
		{ is: 'build', means: 'What is your name?', right: '¿Cómo te llamas?', why: '**te** comes before the verb.' }
	].map((line) => `${JSON.stringify(line)}\n`);
	if (options.model === 'no-guide') write(['I would rather not.']);
	// Ends after the phrases, until it is asked for the rest.
	else if (options.model === 'half-a-guide')
		write(prompt.includes('[What is missing]\nThe rule') ? lines.slice(8) : lines.slice(0, 8));
	// The first two groups are there, and then it takes a while.
	else write(lines, options.model === 'slow-guide' ? 6 : Infinity);
}


/** One of each kind that is asked for, and one in between that cannot be used. */
function writeExercises() {
	const base = {
		...{ target: 'ser', can: 1, mistake: 1, why: '**Yo** goes with **soy**.' },
		...{ rule: 'Each person has a form of its own.', example: ['Soy Eva.', 'I am Eva.'] }
	};
	const others: Record<string, object> = {
		build: { meaning: 'I want a coffee', right: ['quiero un café'], extra: ['una'] },
		reply: {
			situation: 'In a bar',
			lines: [['Camarero', '¿Qué le pongo?']],
			right: 'Un café, por favor.',
			wrong: [['Me llamo Ana.', 'He did not ask for your name.'], ['Son las tres.', 'He did not ask for the time.']]
		},
		fix: { sentence: 'Ana son mi hermana.', wrong: 'son', right: ['es'], others: ['está', 'soy'], meaning: 'Ana is my sister.' },
		change: { source: 'Hablo con Ana.', instruction: 'Yesterday, he', right: ['Habló con Ana.'] },
		say: { situation: 'In a bar', meaning: 'I want a tea.', use: '', right: ['Quiero un té.'] },
		guess: { clues: ['Es de papel.', 'La trae el camarero.', 'Dice cuánto hay que pagar.'], right: ['la cuenta'], wrong: ['la carta', 'el menú'] },
		pair: { words: ['ser', 'estar'], sentences: [['Quiero ___ médico.', 0], ['Quiero ___ en casa.', 1]] }
	};
	const names = ['Ana', 'Luis', 'Eva', 'Juan', 'Sara', 'Pablo', 'Lola', 'Raúl', 'Inés', 'Hugo', 'Alba', 'Leo'];
	const wanted = [...(prompt.split(/\[Write \d+ exercises\]\n/)[1] ?? '').matchAll(/^\d+\. (\w+)/gm)];
	const written = wanted.map(([, kind = ''], index) => {
		const gap = {
			sentence: `Yo ___ ${names[index]}.`,
			meaning: `I am ${names[index]}.`,
			cue: 'ser',
			right: ['soy'],
			wrong: ['es', 'eres'],
			word: 'la palabra'
		};
		// Only the first of the others, as they would all be the same.
		const isNew = wanted.findIndex(([, one]) => one === kind) === index;
		return `${JSON.stringify(isNew && others[kind] ? { kind, ...base, ...others[kind] } : { kind: wanted.some(([, one]) => one === 'gap') ? 'gap' : kind, ...base, ...gap })}\n`;
	});
	write(['Here they are:\n', '{"kind": "gap", "sentence": "no gap"}\n', ...written]);
}
/** Looks something up before the answer, if it may. */
async function search() {
	hasSearched = true;
	const start = (content_block: object) =>
		print({ type: 'stream_event', event: { type: 'content_block_start', content_block } });
	print({ type: 'stream_event', event: { type: 'message_start' } });
	say('Let me look.');
	start({ type: 'tool_use', name: 'WebSearch', input: {} });
	if (prompt.includes('[search slowly]')) await wait(5000);
	const urls = prompt.includes('[search in vain]') ? [] : [
		'https://www.example.com/won?a=1&b=2',
		'http://plain.example.net/',
		'javascript:alert(1)',
		'https://example.com/again',
		'https://sam:secret@example.edu/',
		'https://es.example.org/quien',
		'https://news.example.net/a',
		'https://fourth.example.net/'
	];
	const content = urls.map((url) => ({ title: '<b>Who won</b>', url }));
	print({ type: 'user', tool_use_result: { query: 'x', results: [{ content }, 'Somebody won.'] } });
}
if (options.tools === 'WebSearch' && /\[search( slowly| in vain)?\]/.test(prompt)) await search();
if (options.model === 'no-reviews' && schema.includes('"summary"')) process.exit(3);
if (schema.includes('"doubt"')) {
	const notes = [...prompt.matchAll(/^(\d+)\. (.*)$/gm)].map(([, number, note = '']) => {
		const doubt = note.includes('legend') ? 'It is a legend' : '';
		return { number: Number(number), doubt, keep: !doubt };
	});
	print({ type: 'result', is_error: false, result: '', structured_output: { notes } });
} else if (system.includes('they read one note')) {
	const before = prompt.match(/^- .*\*\*/gm)?.length ?? 0;
	const notes = Array.from({ length: 8 }, (_, index) => `**palabra${before + index + 1}** is a word.`);
	write(['Here they are:\n', '**Olé** is from a legend.\n', ...notes.map((note, index) => `${index + 1}. ${note}\n`)]);
} else if (schema.includes('"greeting"')) {
	const guided = { greeting: 'You meet a friend. Say hello: **Ho…**' };
	const free = { greeting: '**Hola**, what shall we do?', ideas: ['Telling the time', 'Food'] };
	const structured_output = schema.includes('"ideas"') ? free : guided;
	print({ type: 'result', is_error: false, result: '', structured_output });
} else if (schema.includes('"summary"')) {
	const review = {
		skills: [{ name: 'Telling the time', mastery: 'weak', note: 'Says "son la una"' }],
		interests: ['climbing'],
		wrongInterests: ['chess'],
		gender: 'feminine',
		fixed: prompt.includes('es la una, claro') ? [1, 9] : [],
		...(schema.includes('"shown"') && {
			shown: prompt.includes('hola y adiós')
				? [
						{ can: 1, words: 'adiós' },
						{ can: 2, words: 'gracias' },
						{ can: 9, words: 'adiós' }
					]
				: []
		}),
		next: 'Quarter hours.',
		summary: prompt.includes('[debug]') ? prompt : 'You can say what time it is.'
	};
	print({ type: 'result', is_error: false, result: '', structured_output: review });
} else if (schema.includes('"topics"')) {
	const topics = ['At the market', 'Climbing'];
	print({ type: 'result', is_error: false, result: '', structured_output: { topics } });
} else if (/You write something (very short )?to listen to/.test(system)) {
	writeClip();
} else if (schema.includes('"isRight"')) {
	const isRight = prompt.includes('vale');
	const structured_output = { why: isRight ? 'People say both.' : 'That is another person.', isRight };
	print({ type: 'result', is_error: false, result: '', structured_output });
} else if (system.includes('You write a guided lesson')) {
	writeGuide();
} else if (system.includes('You write exercises for')) {
	if (options.model === 'no-exercises') write(['I would rather not.']);
	else writeExercises();
} else if (system.includes('One JSON object') || system.includes('one JSON object')) {
	writeWords();
} else if (schema.includes('"ideas"')) {
	const titles = [
		...['A cat at the market', 'A lost key', 'The man in the lift', 'Two tickets to Lima'],
		...['The last bus', 'An empty house', 'Who paid for dinner', 'A dog called Tax']
	];
	const ideas =
		options.model === 'no-ideas'
			? [{ title: 'A story '.repeat(20), drawing: 'cat' }]
			: titles.map((title, index) => ({
					// Others for those who have seen these.
					title: prompt.includes(title) ? `Not ${title.toLowerCase()}` : title,
					drawing: index ? 'key' : 'cat'
				}));
	print({ type: 'result', is_error: false, result: '', structured_output: { ideas } });
} else if (system.includes('edit very simple texts')) {
	if (options.model === 'no-second-look') process.exit(3);
	write([prompt.includes('algo raro') ? '{"was":"El gato mira.","now":"El gato nos mira."}' : 'OK']);
} else if (/You write something (very short )?to read/.test(system)) {
	const asked = prompt.includes('[The story so far]\n# ')
		? 'the story so far'
		: prompt.split('[What they want to read]\n')[1]?.split('\n')[0];
	const long = prompt.includes('[long]') ? Array(12).fill(`\n\n${'Llueve mucho. '.repeat(30)}`) : [];
	const acted = system.includes('cue in square brackets') ? ['\n\n[sur', 'prised] —¿Otro gato? Aquí ya hay dos —dice Ana.'] : [];
	const kind = system.includes('one word that says what it is') ? [asked?.startsWith('[letter]') ? 'letter\n' : 'story\n'] : [];
	write([...kind, '# El gato', `\n\nEl gato mira. Ana se dio cuenta.\n\nPide: ${asked}`, ...acted, ...long]);
} else if (system.includes('You rewrite a text')) {
	write(['# Más fácil\n\n', prompt.includes('El gato mira') ? 'Un gato.' : 'Nada.']);
} else if (system.includes('You copy the text out')) {
	if (options.model === 'nothing') write(['NOTHING']);
	else write([`# Una foto\n\nEl gato mira.\n\n`, files.join(', ')]);
} else if (system.includes('taps words they do not know')) {
	writeGlosses();
} else if (/has (?:tapped a word|marked a few words)/.test(system)) {
	lookUp();
} else if (system.includes('read a text in')) {
	const kind = /They want ([a-z ]+)|They ask/.exec(system)?.[1] ?? 'question';
	write([`**${kind}** `, prompt.includes('[debug]') ? prompt : '> **mira bien** look well']);
} else if (system.includes('how it comes out when they get a sound of it wrong')) {
	const lines = [...prompt.matchAll(/^(\d+)\. (.+)$/gm)].filter(([, , word]) => word !== 'xyzzy');
	write([
		'Here they are:\n',
		// Thinks better of it.
		...(prompt.includes('perro') ? ['1 | tos | Cough.\n', '1 | | …\n'] : []),
		...lines.map(([, number, word = '']) => `${number} | ${MIX_UPS[word] ? `${MIX_UPS[word]} | Roll the **r** of **${word}**.` : '|'}\n`)
	]);
} else if (system.includes('Tell them how to say it')) {
	write([`Roll your tongue in **${/Word: (.*)/.exec(prompt)?.[1]}**.`]);
} else if (system.includes('on the side of a lesson')) {
	write(['Because ', prompt.includes('[debug]') ? prompt : '**casa** is feminine.']);
} else {
	const title = options.resume ? '' : '<title>A lesson</title>\n';
	const found = [
		...(prompt.includes('son la una') ? ['{"wrong":"son la una","right":"es la una","why":"One hour.\\nNot two."}'] : []),
		...(prompt.includes('pequeño') ? ['{"wrong":"pequeño","right":"pequeña","why":"La.","small":true}'] : [])
	];
	const mistakes = found.length ? `<mistakes>[${found}]</mistakes>\n` : '';
	const seen = {
		prompt,
		args: process.argv.slice(2),
		env: Object.keys(process.env),
		caching: process.env.DISABLE_PROMPT_CACHING ? 'off' : 'on',
		cwd: process.cwd()
	};
	const reply = prompt.includes('[debug]')
		? JSON.stringify(seen)
		: prompt.includes('[deep]')
			? `${'>'.repeat(5000)} deep`
			: prompt.includes('[layout]')
				? LAYOUT
				: '**Hola** <b>there</b>';
	const tone = prompt.includes('<tone>') ? '<tone>amused</tone>\n' : '';
	write([title, mistakes, tone, `<reply>${reply}</reply>`]);
}
