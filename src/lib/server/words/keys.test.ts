import { expect, it } from 'vitest';
import { isSameWord, looksLike, pairOf, wordKey } from './keys.ts';

const same = (language: string, one: string, other: string) =>
	isSameWord(wordKey(one, language), wordKey(other, language));

it('sees through articles, case, punctuation and notes', () => {
	expect(wordKey('La  Casa.', 'es')).toEqual({ key: 'casa', article: 'f' });
	expect(same('es', 'la casa', 'Casa')).toBe(true);
	expect(same('es', '¿Qué tal?', 'qué tal')).toBe(true);
	expect(same('es', 'el perro (animal)', 'un perro')).toBe(true);
	expect(same('fr', "l'eau", 'l’eau')).toBe(true);
	expect(same('fr', "l'eau", 'eau')).toBe(true);
	expect(same('en', 'to go', 'go')).toBe(true);
	expect(same('en', '(to) go', 'to go')).toBe(true);
	expect(same('es', 'el/la estudiante', 'el estudiante')).toBe(true);
	expect(same('de', 'der / die Angestellte', 'die Angestellte')).toBe(true);
	expect(same('de', '(sich) freuen', 'sich freuen')).toBe(true);
	expect(wordKey('(hola)', 'es').key).toBe('hola');
	expect(same('de', 'der Tisch', 'Tisch')).toBe(true);
	expect(same('ja', '食べる【たべる】', '食べる')).toBe(true);
	expect(same('ru', 'молоко́', 'молоко')).toBe(true);
	expect(same('ar', 'كِتَاب', 'كتاب')).toBe(true);
});

it('keeps different words apart', () => {
	expect(same('es', 'el capital', 'la capital')).toBe(false);
	expect(same('de', 'der See', 'die See')).toBe(false);
	expect(same('es', 'el año', 'el ano')).toBe(false);
	expect(same('es', 'ir', 'irse')).toBe(false);
	expect(same('fr', "d'accord", "l'accord")).toBe(false);
	const [meal, eat] = [wordKey('das Essen', 'de'), wordKey('essen', 'de')];
	expect(isSameWord({ ...meal, kind: 'noun' }, { ...eat, kind: 'verb' })).toBe(false);
	expect(isSameWord({ ...meal, kind: 'noun' }, { ...eat, kind: 'other' })).toBe(true);
	// An article alone is a word too, and so is one from another language.
	expect(wordKey('la', 'es')).toEqual({ key: 'la', article: '' });
	expect(wordKey('de tafel', 'es').key).toBe('de tafel');
	expect(wordKey('…', 'es').key).toBe('');
});

it('knows the two verbs of a Polish pair', () => {
	expect(pairOf('robić / zrobić', 'pl')).toEqual(['robić', 'zrobić']);
	expect(pairOf('brać/wziąć', 'pl')).toEqual(['brać', 'wziąć']);
	expect(pairOf('uczyć / nauczyć się', 'pl')).toEqual(['uczyć się', 'nauczyć się']);
	expect(pairOf('móc, zmóc', 'pl')).toEqual(['móc', 'zmóc']);
	for (const term of ['robić', 'duży / mały', 'student / studentka', 'biało-czerwony'])
		expect(pairOf(term, 'pl')).toBeNull();
	expect(pairOf('robić / zrobić', 'cs')).toBeNull();
	expect(wordKey('Robić / zrobić (coś)', 'pl')).toEqual({
		...{ key: 'robić zrobić', article: '' },
		forms: ['robić', 'zrobić']
	});
	expect(same('pl', 'dziękuję', 'dziękuje')).toBe(false);
});

it('notices words that look alike', () => {
	const alike = (one: string, other: string) => looksLike(wordKey(one, 'es'), wordKey(other, 'es'));
	expect(alike('el hombre', 'el hombro')).toBe(true);
	expect(alike('el año', 'el ano')).toBe(true);
	expect(alike('el capital', 'la capital')).toBe(true);
	expect(alike('caro', 'cara')).toBe(false);
	expect(alike('la mesa', 'la silla')).toBe(false);
	expect(looksLike(wordKey('学生', 'zh'), wordKey('学校', 'zh'))).toBe(false);
});
