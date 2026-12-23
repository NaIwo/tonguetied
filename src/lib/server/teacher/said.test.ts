import { describe, expect, it } from 'vitest';
import { isFinished, noInterruption } from './said.ts';

describe('whether they are done', () => {
	it.each([
		['es', 'Ayer fui al cine con mi hermana.'],
		['es', 'Sí.'],
		['es', '¿Cómo se dice con?'],
		['de', 'Ich habe am Wochenende Fußball gespielt'],
		['de', 'Ich rufe dich an.'],
		['de', 'Kommst du mit?'],
		['en', 'I like that.'],
		['en', 'I think so'],
		['fr', 'Je ne sais pas.'],
		['it', 'Mi piace molto.'],
		['pl', 'Nie wiem.'],
		['es', 'Para mí']
	])('%s: %s', (language, text) => expect(isFinished(text, [language, 'en'])).toBe(true));

	it.each([
		['es', 'Ayer fui al cine con'],
		['es', 'Ayer fui al cine con mi.'],
		['es', 'Yo quiero, eh...'],
		['es', 'Quiero…'],
		['es', 'Bueno, um.'],
		['es', 'Y después,'],
		['de', 'Ich habe am Wochenende mit meinem'],
		['de', 'Weil ich'],
		['en', 'I went there because'],
		['fr', "Je pense que c'est"],
		['fr', 'Je pense que c’est'],
		['it', 'Ieri sono andato al'],
		['pl', 'Byłem w kinie z'],
		['es', 'Hm']
	])('they are not. %s: %s', (language, text) => expect(isFinished(text, [language])).toBe(false));

	it('may stop in the middle of the other language, too', () => {
		expect(isFinished('How do you say the', ['es', 'en'])).toBe(false);
	});
});

describe('what is said into a reply', () => {
	const reply = 'Una hermana, qué bien. Yo conozco a muchas personas con hermanas. **¿Y qué película visteis?**';
	const heard = 'Una hermana, qué bien. Yo conozco a muchas';
	const what = (text: string, upTo = heard) => noInterruption(text, reply, upTo, ['es', 'pl']);

	it('is nothing when they only show that they listen', () => {
		for (const text of ['Mhm.', 'Aha', 'Sí, sí.', 'No tak.', 'Vale']) expect(what(text)).toBe('nothing');
	});

	it('is an echo when it is the teacher from the loudspeaker', () => {
		expect(what('Yo conozco a muchas personas.')).toBe('echo');
		// Not every word comes back whole.
		expect(what('conozco a mucho personas')).toBe('echo');
		expect(what('Muchas')).toBe('echo');
	});

	it('counts otherwise, also with words of the teacher in it', () => {
		for (const text of ['Espera.', 'No, no es verdad.', '¿Qué es conozco?', 'Muchas gracias, pero no.', 'Una hermana'])
			expect(what(text, text === 'Una hermana' ? `${heard} personas con hermanas. **¿Y qué película` : heard)).toBeNull();
	});

	it('is an answer once the question was heard', () => {
		expect(what('Sí.', 'Una hermana, qué bien. Yo conozco a muchas personas con hermanas. **¿Y qué película')).toBeNull();
	});
});
