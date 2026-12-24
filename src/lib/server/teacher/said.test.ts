import { describe, expect, it } from 'vitest';
import { isFinished, isThinking, noInterruption, soundsLike, withoutNoise } from './said.ts';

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

describe('noise that was written down', () => {
	it.each([
		['es', 'Jajaja.'],
		['es', '¡Ja, ja, ja!'],
		['es', 'Ah ah ah!'],
		['es', 'Jejeje, jaja.'],
		['it', 'Ahahah!'],
		['it', 'Eheh.'],
		['it', 'Mh, mh.'],
		['it', 'Ehm...'],
		['it', 'Uff.'],
		['en', 'Haha.'],
		['en', 'Ha, ha!'],
		['en', 'Hahaha! Hm.'],
		['de', 'Hahaha.'],
		['de', 'Hihi!'],
		['de', 'Puh.'],
		['fr', 'Héhé.'],
		['fr', 'Euh...'],
		['fr', 'Pfff.'],
		['pl', 'Hahaha'],
		['pl', 'Cha, cha, cha!'],
		['pl', 'Mhm. Yyy...'],
		['es', '…'],
		['es', '']
	])('is nothing. %s: %s', (learning, text) => expect(withoutNoise(text, [learning, 'en'])).toBe(''));

	it.each([
		['es', 'Jajaja, no lo sé.', 'No lo sé.'],
		['es', 'Quiero un café. Jajaja.', 'Quiero un café.'],
		['it', 'Buongiorno, vorrei un caffè. Mh.', 'Buongiorno, vorrei un caffè.'],
		['it', 'Vorrei un caffè. Uff.', 'Vorrei un caffè.'],
		['it', 'Vorrei un caffè. Ehm...', 'Vorrei un caffè.'],
		['it', 'Ahahah! Non lo so.', 'Non lo so.'],
		['en', 'I like it, haha.', 'I like it.'],
		['de', 'Hahaha, ja, ich komme.', 'Ja, ich komme.'],
		['fr', "Héhéhé, c'est vrai.", "C'est vrai."],
		['pl', 'Nie wiem, hahaha.', 'Nie wiem.']
	])('is left out. %s: %s', (learning, text, rest) => expect(withoutNoise(text, [learning, 'en'])).toBe(rest));

	it.each([
		['es', 'Aha.'],
		['es', '¡Ahí!'],
		['es', 'Oh.'],
		['es', '¿Eh?'],
		['es', 'Ya, ya.'],
		['es', 'El jamón, los ajos y la hija de Jaime.'],
		['it', 'Ahi!'],
		['it', 'Ho una casa.'],
		['it', 'Ah, ho capito.'],
		['it', 'Eh, sì.'],
		['de', 'Ja, ja.'],
		['de', 'Jaja, ich komme.'],
		['de', 'Aha!'],
		['de', 'Oh ja.'],
		['fr', 'Ah bon ?'],
		['fr', 'Oh là là !'],
		['pl', 'Kup jaja.'],
		['pl', 'Ach, tak.'],
		['pl', 'Aha, rozumiem.'],
		['en', 'Hi, hi!'],
		['en', 'Uh-huh.'],
		['en', 'He has a hat.']
	])('is not every word that sounds like it. %s: %s', (learning, text) =>
		expect(withoutNoise(text, [learning, 'fr'])).toBe(text)
	);

	it('may be a word of their own language', () => {
		expect(withoutNoise('Jak powiedzieć jaja?', ['es', 'pl'])).toBe('Jak powiedzieć jaja?');
		// On its own it is how they laugh in Spanish.
		expect(withoutNoise('Jaja.', ['es', 'pl'])).toBe('');
		expect(withoutNoise('Ja, ja.', ['es', 'de'])).toBe('Ja, ja.');
	});

	it('says that they are not done when they look for a word', () => {
		for (const text of ['Vorrei un caffè. Ehm...', 'Quiero, eh', 'Um.']) expect(isThinking(text)).toBe(true);
		for (const text of ['Vorrei un caffè. Mh.', 'Uff.', 'Hahaha.', 'Vorrei un caffè.', '']) expect(isThinking(text)).toBe(false);
	});

	it('is no reason to answer the same again', () => {
		expect(soundsLike('Hola, ¿qué tal?', 'hola qué tal')).toBe(true);
		expect(soundsLike('Hola.', 'Hola a todos.')).toBe(false);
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
