import { describe, expect, it } from 'vitest';
import { castOf, sidesOf, turnsOf } from './speakers.ts';

/** The side of every line, with a dot for those that nobody says. */
const sides = (...lines: string[]) => turnsOf(lines).map((turn) => turn?.side ?? '.').join('');

describe('who speaks', () => {
	it('is found in front of a colon', () => {
		expect(sides('En el tren.', 'Señora: ¿Quieres?', 'Lucía: Gracias.', 'Señora: De nada.')).toBe('.010');
		expect(turnsOf(['Ana: Hola', 'Luis: ¡Hola!', 'Ana: Adiós'])[1]).toEqual({
			side: 1,
			name: 4,
			speech: 6
		});
	});
	it('can have a longer name, and do something meanwhile', () => {
		expect(sides('Sra. García: Hola.', 'Kellner 2: Ja.', 'Sra. García (ríe): No.')).toBe('010');
		expect(sides('Marie : Salut !', 'Jean-Luc : Ça va ?', 'MARIE : Oui.')).toBe('010');
	});
	it('is found in other alphabets', () => {
		expect(sides('小明\uff1a你好\uff01', '老师\uff1a早上好。', '小明\uff08笑\uff09\uff1a再见。')).toBe('010');
		expect(sides('أحمد: مرحبا', 'ليلى: أهلا', 'أحمد: كيف حالك؟')).toBe('010');
		expect(sides('Аня: Привет.', 'Олег: Привет.', 'Аня: Пока.')).toBe('010');
	});
	it('may speak only once, next to the others', () => {
		expect(sides('Ana: Hola.', 'Luis: Hola.', 'Ana: ¿Un café?', 'Camarero: ¿Qué desean?')).toBe('0101');
		expect(sides('Lugar: Madrid', '', 'Ana: Hola.', 'Luis: Hola.', 'Ana: Adiós.')).toBe('..010');
	});
	it('is nobody in a list, a letter or a time', () => {
		expect(sides('Ingredientes: pan y queso', 'Tiempo: 20 minutos', 'Precio: 3 euros')).toBe('...');
		expect(sides('Querida Ana: te escribo.', 'Un abrazo.')).toBe('..');
		expect(sides('A las 10:30 llega.', 'Son las 11:15.', 'A las 10:45 sale.')).toBe('...');
		expect(sides('Nota: uno.', 'Nota: dos.', 'Nota: tres.')).toBe('...');
		expect(sides('ella dice: hola', 'él dice: hola', 'ella dice: adiós')).toBe('...');
		expect(sides('Ana:', 'Luis:', 'Ana:')).toBe('...');
	});
});

it('gives somebody new the other side than who has just spoken', () => {
	expect(sidesOf(['Señora', 'Lucía', 'Carmen', 'Lucía', 'Señora'])).toEqual([0, 1, 0, 1, 0]);
	expect(sidesOf(['A', 'B', 'A', 'C'])).toEqual([0, 1, 0, 1]);
	expect(sidesOf(['A', 'A'])).toEqual([0, 0]);
});

describe('who reads what', () => {
	const cast = (language: string, ...names: string[]) => names.map(castOf(names, language));

	it('is the usual voice when nobody talks', () => {
		expect(castOf([], 'es')(null)).toBe('woman');
	});
	it('goes by the name', () => {
		expect(cast('es', 'Luis', 'Carmen')).toEqual(['man', 'woman']);
		expect(cast('es', 'Camarero', 'Señora', 'Pedro')).toEqual(['man', 'woman', 'other-man']);
		expect(cast('it', 'Andrea', 'Giulia')).toEqual(['man', 'woman']);
		expect(cast('de', 'Andrea', 'Uwe', 'Verkäuferin')).toEqual(['woman', 'man', 'other-woman']);
		expect(cast('fr', 'Pierre', 'Hélène')).toEqual(['man', 'woman']);
	});
	it('is another one for everybody whose name says nothing', () => {
		expect(new Set(cast('es', 'A', 'B')).size).toBe(2);
		expect(new Set(cast('es', 'A', 'B', 'C', 'D')).size).toBe(4);
	});
	it('is somebody else who tells the story', () => {
		for (const names of [['Ana', 'Lucía'], ['Ana', 'Luis'], ['Luis', 'Pedro'], ['Ana', 'Luis', 'Lucía']]) {
			const voiceOf = castOf(names, 'es');
			expect(names.map(voiceOf)).not.toContain(voiceOf(null));
		}
	});
	it('stays the same, whatever they do meanwhile', () => {
		const voiceOf = castOf(['Ana', 'Ana (ríe)', 'Lucía'], 'es');
		expect(voiceOf('ANA')).toBe(voiceOf('Ana (ríe)'));
		expect(voiceOf('Lucía')).toBe('other-woman');
	});
});
