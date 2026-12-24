import { describe, expect, it } from 'vitest';
import { hideAnswer, hintFor, shuffled } from './ask.ts';
import { accept, check, mistakeIn, readAnswer } from './check.ts';
import { compare, isTypo, type Asked } from './compare.ts';
import type { Exercise } from './types.ts';

const target = { name: '' };
const why = 'Because.';
const rules = (language: string, strictAccents = false) => ({ language, strictAccents });
/** What comes of an answer, with what differs as [written→right]. */
function outcome(language: string, given: string, right: string | string[], asked: Asked = {}, strict = false) {
	const { result, yours } = compare(given, [right].flat(), rules(language, strict), asked);
	const marked = yours.map(({ text, right }) => (right === undefined ? text : `[${text}→${right}]`));
	return `${result}: ${marked.join('')}`;
}
const result = (...given: Parameters<typeof outcome>) => outcome(...given).split(':')[0];

describe('what is not a mistake', () => {
	it.each([
		// Capitals, punctuation, spaces.
		['es', 'que  tal estás', '¿Que tal estás?'],
		['es', 'HOLA, ANA', '¡Hola, Ana!'],
		['es', '  hola   ana ', 'Hola, Ana.'],
		['de', 'ich habe einen hund', 'Ich habe einen Hund.'],
		['fr', 'Ça va ?', 'Ça va?'],
		['fr', 'Ça va\u00a0?', 'Ça va ?'],
		['fr', '« Bonjour »', '"Bonjour"'],
		['en', '“Hello” – he said', 'Hello, he said…'],
		// Apostrophes of every kind.
		['fr', 'l’eau', "l'eau"],
		['fr', "l' eau", 'l’eau'],
		['fr', 'l eau', "l'eau"],
		['fr', "aujourd'hui", 'aujourd’hui'],
		['it', 'un´amica', 'un’amica'],
		['it', "c' è", 'c’è'],
		['en', 'don`t', 'don’t'],
		['de', 'wie gehts', 'Wie geht’s?'],
		// Contractions, both ways.
		['en', 'I am tired', "I'm tired."],
		['en', "I'm tired", 'I am tired.'],
		['en', 'it is cold and she has left', "It's cold and she's left."],
		['en', "He's got it", 'He has got it'],
		['en', 'I would go', "I'd go"],
		['en', "I'd gone", 'I had gone'],
		['en', 'we cannot come', "We can't come"],
		['en', 'he can not', 'He cannot'],
		['en', 'they will not', "They won't"],
		['en', 'You do not know', 'You don’t know'],
		['en', "They've said we'll see", 'They have said we will see'],
		['en', 'let us go', 'Let’s go'],
		['de', 'Wie geht es dir', 'Wie geht’s dir?'],
		// Letters that a keyboard does not have.
		['fr', 'ma soeur', 'ma sœur'],
		['fr', 'le coeur', 'Le cœur'],
		// Hyphens are only seen as a space.
		['fr', 'est ce que tu viens', 'Est-ce que tu viens ?'],
		['en', 'well known', 'well-known'],
		// The same letter in two pieces.
		['es', 'mañana', 'mañana'],
		// Numbers.
		['es', '612345678', '612 345 678'],
		['de', '1000', '1.000'],
		['en', '10.30', '10:30']
	])('%s: %s', (language, given, right) => {
		expect(result(language, given, right)).toBe('right');
	});

	it('takes any of the right answers', () => {
		const { result, right } = compare('Vale', ['De acuerdo', 'Vale'], rules('es'));
		expect([result, right]).toEqual(['right', 'Vale']);
	});

	it('does not ask for a pronoun that nobody needs', () => {
		const sentence = { isSentence: true };
		expect(result('es', 'yo vivo en Madrid', 'Vivo en Madrid.', sentence)).toBe('right');
		expect(result('es', 'Vivo en Madrid', 'Yo vivo en Madrid.', sentence)).toBe('right');
		expect(result('it', 'abito a Roma', 'Io abito a Roma.', sentence)).toBe('right');
		expect(result('es', 'también', 'Yo también', sentence)).toBe('wrong');
		expect(result('de', 'wohne in Berlin', 'Ich wohne in Berlin.', sentence)).toBe('wrong');
		expect(result('es', 'yo vivo en Madrid', 'Vivo en Madrid.')).toBe('wrong');
	});

	it('takes a word with, without and with another article, as the word is what was asked for', () => {
		const word = { isWord: true };
		expect(result('es', 'cuenta', 'la cuenta', word)).toBe('right');
		expect(result('fr', 'l’eau', 'eau', word)).toBe('right');
		expect(result('it', 'acqua', "l'acqua", word)).toBe('right');
		expect(result('en', 'to swim', 'swim', word)).toBe('right');
		expect(result('de', 'Tisch', 'der Tisch', word)).toBe('right');
		expect(result('de', 'die Tisch', 'der Tisch', word)).toBe('right');
	});
});

describe('accents', () => {
	it.each([
		['es', 'manana', 'mañana'],
		['es', 'esta aqui', 'está aquí'],
		['fr', 'tres fatigue', 'très fatigué'],
		['it', 'perche', 'perché'],
		['it', 'perchè', 'perché'],
		['de', 'schon', 'schön']
	])('%s: %s is right, and the accent is shown', (language, given, right) => {
		expect(result(language, given, right)).toBe('close');
		expect(result(language, given, right, {}, true)).toBe('wrong');
	});

	it('shows which one', () => {
		expect(outcome('es', 'Ana esta en casa', 'Ana está en casa.')).toBe('close: Ana [esta→está] en casa');
	});

	it('takes German without its letters, however strict', () => {
		for (const strict of [true, false]) {
			expect(result('de', 'schoen', 'schön', {}, strict)).toBe('close');
			expect(result('de', 'Strasse', 'Straße', {}, strict)).toBe('close');
			expect(result('de', 'Weiß', 'weiss', {}, strict)).toBe('close');
		}
	});

	it('is strict where the accent is what makes the difference', () => {
		const others = ['hablo', 'hablaba'];
		expect(result('es', 'hablo', 'habló', { others })).toBe('wrong');
		expect(result('es', 'Habló', 'habló', { others })).toBe('right');
	});
});

describe('slips', () => {
	it.each([
		['en', 'tomorow', 'tomorrow'],
		['en', 'recieved', 'received'],
		['en', 'writen', 'written'],
		['es', 'restaurnte', 'restaurante'],
		['es', 'ciudda', 'ciudad'],
		['fr', 'apeler', 'appeler'],
		['de', 'Krankenwgen', 'Krankenwagen'],
		['en', 'confortable', 'comfortable'],
		['en', 'dont', "don't"]
	])('%s: %s is close enough', (language, given, right) => {
		expect(result(language, given, right)).toBe('close');
	});

	it.each([
		// Other forms, not typos.
		['es', 'trabajas', 'trabaja'],
		['es', 'trabaja', 'trabajo'],
		['es', 'comimos', 'comemos'],
		['es', 'trabajemos', 'trabajamos'],
		['de', 'einen', 'einem'],
		['de', 'kommst', 'kommt'],
		['de', 'sprecht', 'spricht'],
		['de', 'großen', 'großer'],
		['en', 'walked', 'walks'],
		['en', 'began', 'begun'],
		['fr', 'parles', 'parlez'],
		['it', 'parlano', 'parlavano'],
		// Other words.
		['es', 'casa', 'caso'],
		['es', 'coche', 'noche'],
		['en', 'house', 'mouse'],
		['es', 'puerto', 'puerta'],
		['es', 'el', 'la'],
		['en', 'than', 'then'],
		['en', '15000', '16000']
	])('%s: %s is not %s', (language, given, right) => {
		expect(result(language, given, right)).toBe('wrong');
	});

	it('does not take a word that was there to choose from for a typo', () => {
		expect(isTypo('desierto', 'desiertto')).toBe(true);
		expect(result('en', 'writen', 'written')).toBe('close');
		expect(result('en', 'writen', 'written', { others: ['writen'] })).toBe('wrong');
		expect(result('es', 'por que', 'porque')).toBe('close');
		expect(result('es', 'por que', 'porque', { others: ['por que'] })).toBe('wrong');
	});

	it('allows one, and not every word', () => {
		expect(result('en', 'I recieved a leter yesterday', 'I received a letter yesterday')).toBe('wrong');
		expect(result('en', 'I recieved a letter yesterday', 'I received a letter yesterday')).toBe('close');
	});

	it('keeps prices apart', () => {
		expect(result('es', '350', '3,50')).toBe('wrong');
		expect(result('es', '3.50', '3,50 €')).toBe('right');
	});
});

describe('what differs', () => {
	it.each([
		['Yo es de Polonia', 'Yo soy de Polonia.', 'wrong: Yo [es→soy] de Polonia'],
		['voy la playa', 'Voy a la playa.', 'wrong: voy [→a] la playa'],
		['voy a la', 'Voy a la playa.', 'wrong: voy a la [→playa]'],
		['a la playa', 'Voy a la playa.', 'wrong: [→Voy] a la playa'],
		['voy a la la playa', 'Voy a la playa.', 'wrong: voy a [la→] la playa'],
		['Quiero dos café, por favor', 'Quiero dos cafés, por favor.', 'wrong: Quiero dos [café→cafés], por favor'],
		// Nothing much in common.
		['no sé', 'Me gustaría reservar una mesa.', 'wrong: [no sé→Me gustaría reservar una mesa.]'],
		['', 'Hola', 'wrong: '],
		['¿?', 'Hola', 'wrong: [¿?→Hola]']
	])('%s', (given, right, shown) => {
		expect(outcome('es', given, right)).toBe(shown);
	});

	it('compares with the answer that is nearest', () => {
		expect(outcome('es', 'me pone uno café', ['Quiero un café', 'Me pone un café'])).toBe(
			'wrong: me pone [uno→un] café'
		);
	});

	it('is done in time with whatever is sent', () => {
		const long = "it's ".repeat(400);
		expect(compare(long, [long, 'no'], rules('en')).result).toBeTypeOf('string');
	});
});

const gap: Exercise = {
	kind: 'gap',
	target: { name: 'ser' },
	why,
	before: 'Yo ',
	after: ' de Polonia.',
	meaning: 'I am from Poland.',
	cue: 'ser',
	options: ['es', 'soy', 'estoy'],
	accepted: ['soy']
};
const reply: Exercise = {
	kind: 'reply',
	target,
	why,
	situation: 'In a bar',
	lines: [{ speaker: 'Waiter', text: '¿Qué le pongo?' }],
	options: [
		{ text: 'Un café, por favor.', wrong: '' },
		{ text: 'Me llamo Ana.', wrong: 'He did not ask who you are.' }
	]
};
const fix: Exercise = {
	kind: 'fix',
	target,
	why,
	words: ['Ana', 'son', 'mi', 'hermana'],
	wrong: 1,
	meaning: 'Ana is my sister.',
	options: ['es', 'está', 'soy'],
	accepted: ['es']
};
const pair: Exercise = {
	kind: 'pair',
	target,
	why,
	words: ['ser', 'estar'],
	sentences: [
		{ text: 'Quiero ___ médico.', word: 0 },
		{ text: 'Quiero ___ en casa.', word: 1 }
	]
};
const change: Exercise = {
	kind: 'change',
	target: { name: 'habló' },
	why,
	source: 'Hablo con Ana.',
	instruction: 'Yesterday, he',
	tiles: ['Ana', 'habló', 'con'],
	accepted: ['Habló con Ana.']
};
const es = rules('es');

describe('every kind', () => {
	it('gap', () => {
		expect(check(gap, 'soy', es).result).toBe('right');
		expect(check(gap, 'estoy', es)).toMatchObject({ result: 'wrong', parts: [{ right: 'soy' }] });
		expect(mistakeIn(gap, 'es', check(gap, 'es', es))).toEqual({
			wrong: 'Yo es de Polonia.',
			right: 'Yo soy de Polonia.'
		});
		expect(mistakeIn(gap, '', check(gap, '', es))).toBeNull();
	});

	it('reply', () => {
		expect(check(reply, 'Un café, por favor.', es).result).toBe('right');
		expect(check(reply, 'Me llamo Ana.', es)).toMatchObject({
			result: 'wrong',
			reason: 'He did not ask who you are.',
			parts: [{ right: 'Un café, por favor.' }]
		});
		expect(check(reply, 'anything', es)).toMatchObject({ result: 'wrong', reason: '' });
		const both = accept(reply, 'Me llamo Ana.');
		expect(both && check(both, 'Me llamo Ana.', es).result).toBe('right');
		expect(accept(reply, 'anything')).toBeNull();
	});

	it('fix: the word has to be found and put right', () => {
		expect(check(fix, '1\nes', es).result).toBe('right');
		expect(check(fix, '1\nestá', es).parts.map(({ result }) => result)).toEqual(['right', 'wrong']);
		expect(check(fix, '2\nes', es).parts.map(({ result }) => result)).toEqual(['wrong', 'right']);
		for (const answer of ['', '1', 'es', '99\nes', '-1\nes', '1\nson'])
			expect(check(fix, answer, es).result).toBe('wrong');
		expect(mistakeIn(fix, '1\nestá', check(fix, '1\nestá', es))).toEqual({
			wrong: 'Ana está mi hermana',
			right: 'Ana es mi hermana'
		});
		expect(mistakeIn(fix, '2\nes', check(fix, '2\nes', es))).toBeNull();
		const more = accept(fix, '1\nserá');
		expect(more && check(more, '1\nserá', es).result).toBe('right');
		expect(accept(fix, '2\nsu')).toBeNull();
	});

	it('pair: both sentences', () => {
		expect(check(pair, 'ser\nestar', es).result).toBe('right');
		expect(check(pair, 'estar\nestar', es).parts.map(({ result }) => result)).toEqual(['wrong', 'right']);
		expect(mistakeIn(pair, 'estar\nser', check(pair, 'estar\nser', es))).toEqual({
			wrong: 'Quiero estar médico.',
			right: 'Quiero ser médico.'
		});
		expect(accept(pair, 'estar\nser')).toBeNull();
	});

	it('change: what stays as it was is no slip', () => {
		expect(check(change, 'habló con Ana', es).result).toBe('right');
		expect(check(change, 'hablo con Ana', es).result).toBe('wrong');
		expect(check(change, 'él habló con Ana', es).result).toBe('right');
		expect(check(change, 'tú habló con Ana', es).result).toBe('wrong');
		const more = accept(change, 'Le habló a Ana');
		expect(more && check(more, 'le habló a Ana', es).result).toBe('right');
	});

	it('change: another order counts, unless it is all there is to change', () => {
		const resultOf = (source: string, right: string, answer: string) =>
			check({ ...change, source, accepted: [right] }, answer, rules('pl')).result;
		expect(resultOf('Dzisiaj piję kawę.', 'Wczoraj piłem kawę.', 'Piłem kawę wczoraj')).toBe('right');
		expect(resultOf('Dzisiaj piję kawę.', 'Wczoraj piłem kawę.', 'Piję kawę wczoraj')).toBe('wrong');
		expect(resultOf('Piłem kawę wczoraj.', 'Wczoraj piłem kawę.', 'Piłem kawę wczoraj')).toBe('wrong');
	});

	it('build and say', () => {
		const build: Exercise = {
			...{ kind: 'build', target, why, meaning: '' },
			tiles: ['café', 'un', 'quiero', 'una'],
			accepted: ['quiero un café']
		};
		expect(check(build, 'quiero un café', es).result).toBe('right');
		expect(check(build, 'quiero una café', es).result).toBe('wrong');
		const say: Exercise = {
			...{ kind: 'say', target, why, meaning: '', situation: '', use: '', tiles: [] },
			accepted: ['Quiero un café, por favor.', 'Me pone un café, por favor.']
		};
		expect(check(say, 'yo quiero un cafe por favor', es).result).toBe('close');
	});

	it('guess', () => {
		const guess: Exercise = {
			...{ kind: 'guess', target, why, clues: ['Es de papel.'] },
			options: ['la cuenta', 'el cuento'],
			accepted: ['la cuenta']
		};
		expect(check(guess, 'cuenta', es).result).toBe('right');
		expect(check(guess, 'cuento', es).result).toBe('wrong');
		// The article belongs to what is right.
		expect(check(guess, 'factura', es).parts[0]?.yours).toEqual([{ text: 'factura', right: 'la cuenta' }]);
	});

	it('what has been heard', () => {
		const dictation: Exercise = { kind: 'dictation', target, why, line: 0, accepted: ['Son las tres.'] };
		expect(check(dictation, 'son las tres', es).result).toBe('right');
		const place: Exercise = { ...dictation, accepted: ['Está cerca.'] };
		expect(check(place, 'esta cerca', es).result).toBe('close');
		const withTiles = { ...place, tiles: ['Está', 'cerca', 'Esta'] };
		expect(check(withTiles, 'está cerca', es).result).toBe('right');
		expect(check(withTiles, 'Esta cerca', es).result).toBe('wrong');
		expect(hideAnswer(withTiles, 'choose')).toMatchObject({ tiles: withTiles.tiles });
		expect(hideAnswer(withTiles, 'type')).toMatchObject({ tiles: [] });
		expect(hideAnswer(dictation, 'choose')).toMatchObject({ tiles: [] });
		const missing: Exercise = {
			...{ kind: 'missing', target, why, line: 0 },
			words: ['Quedamos', 'a', 'las', 'ocho'],
			gaps: [0, 3],
			options: ['ocho', 'quedamos', 'once']
		};
		expect(check(missing, 'quedamos\nocho', es).result).toBe('right');
		expect(check(missing, 'quedamos\nonce', es).parts.map(({ result }) => result)).toEqual(['right', 'wrong']);
		const details: Exercise = {
			...{ kind: 'details', target, why },
			fields: [
				{ label: 'Time', accepted: ['8:30', 'ocho y media'], line: 0 },
				{ label: 'Price', accepted: ['3,50'], line: 1 }
			]
		};
		expect(check(details, 'a las 8.30\n3.50 €', es).result).toBe('right');
		expect(check(details, 'a las ocho y media\n350', es).parts.map(({ result }) => result)).toEqual([
			'right',
			'wrong'
		]);
		const question: Exercise = { ...reply, kind: 'question', question: 'What?', line: 0 };
		expect(check(question, 'Me llamo Ana.', es).reason).toContain('He did not');
	});

	it('spot: all of the changed words and no others', () => {
		const spot: Exercise = {
			...{ kind: 'spot', target, why, line: 0 },
			words: ['El', 'tren', 'sale', 'a', 'las', 'dos'],
			changed: [1, 5],
			said: ['bus', 'doce']
		};
		expect(check(spot, '5\n1', es).result).toBe('right');
		expect(check(spot, '1', es).parts).toMatchObject([
			{ result: 'right', yours: [{ text: 'tren', right: 'bus' }] },
			{ result: 'wrong', right: 'doce' }
		]);
		expect(check(spot, '1\n5\n2', es).parts.at(-1)).toMatchObject({ result: 'wrong', right: 'sale' });
	});
});

it('reads an answer from a plain form', () => {
	const data = new FormData();
	data.append('answer', ' 1 ');
	data.append('answer', 'es\n\0 así');
	data.append('answer', new Blob(['x']));
	expect(readAnswer(data)).toBe('1\nes así\n');
	expect(readAnswer(new FormData())).toBe('');
	const second = new FormData();
	second.append('answer1', 'estar');
	expect(readAnswer(second)).toBe('\nestar');
});

describe('what the page gets to know', () => {
	it('never has the answer in it', () => {
		for (const mode of ['type', 'choose'] as const)
			for (const exercise of [gap, reply, fix, pair, change]) {
				const asked = JSON.stringify(hideAnswer(exercise, mode));
				for (const secret of ['accepted', '"wrong"', why, 'He did not', '"word"', '"target"'])
					expect(asked).not.toContain(secret);
			}
		expect(hideAnswer(gap, 'type')).toMatchObject({ options: [] });
		expect(hideAnswer(change, 'choose')).toMatchObject({ tiles: change.tiles });
	});

	it('gives a hint that is not the answer', () => {
		expect(hintFor(gap, 'type')).toBe('s…');
		expect(hintFor(gap, 'choose')).toBeNull();
		expect(hintFor(change, 'type')).toBe('Habló …');
		expect(hintFor(reply, 'choose')).toBeNull();
	});

	it('mixes things up without losing any', () => {
		const items = [1, 2, 3, 4, 5];
		expect(shuffled(items).sort()).toEqual(items);
		expect(shuffled(items, () => 0)).toEqual([2, 3, 4, 5, 1]);
	});
});
