import { expect, it } from 'vitest';
import { wordsToSave } from './words.ts';

it('leaves out names and small words', () => {
	const lines = [
		{ speaker: 'Lucía', text: '¿Vamos a Granada con Javi? Javi tiene una cuerda nueva.' },
		{ speaker: 'Pablo', text: 'Pero, Lucía, ¡la cuerda es barata! Granada está lejos.' }
	];
	expect(wordsToSave(lines, 'es')).toEqual([
		['Vamos', 'tiene', 'cuerda', 'nueva'],
		['cuerda', 'barata', 'lejos']
	]);
});

it('keeps the nouns of German', () => {
	const lines = [{ speaker: 'Jonas', text: 'Hallo Jonas, der Zug kommt um neun Uhr. Der Zug!' }];
	expect(wordsToSave(lines, 'de')).toEqual([['Hallo', 'Zug', 'kommt', 'neun', 'Uhr']]);
});

it('knows the small words of Polish', () => {
	const lines = [{ speaker: 'Ewa', text: 'Nie, Marku, on już jest w Krakowie. Czy ma pan bilet?' }];
	expect(wordsToSave(lines, 'pl')).toEqual([['pan', 'bilet']]);
});

it('only leaves out names where it does not know the small words', () => {
	const lines = [{ speaker: 'Ana', text: 'Olá, Ana, a mesa é grande.' }];
	expect(wordsToSave(lines, 'pt')).toEqual([['Olá', 'a', 'mesa', 'é', 'grande']]);
});
