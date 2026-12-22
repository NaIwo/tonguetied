import { expect, it } from 'vitest';
import { markMistakes } from './corrections.ts';

const fix = (wrong: string, right: string) => ({ wrong, right, why: 'why' });

it('marks mistakes where they are, in the order of the message', () => {
	const corrections = [fix('la', 'las'), fix('una cafe', 'un café')];
	expect(markMistakes('Hola, una cafe a la dos', corrections)).toEqual({
		segments: [
			{ text: 'Hola, ' },
			{ text: 'una cafe', right: 'un café' },
			{ text: ' a ' },
			{ text: 'la', right: 'las' },
			{ text: ' dos' }
		],
		rest: []
	});
	expect(markMistakes('Hola', [])).toEqual({ segments: [{ text: 'Hola' }], rest: [] });
});

it('marks only the words that change', () => {
	const marked = (text: string, wrong: string, right: string) =>
		markMistakes(text, [fix(wrong, right)]).segments.filter(({ right }) => right);
	expect(marked('Mi hermana quiero té', 'Mi hermana quiero', 'Mi hermana quiere')).toEqual([
		{ text: 'quiero', right: 'quiere' }
	]);
	expect(marked('a la dos', 'a la dos', 'a las dos')).toEqual([{ text: 'la', right: 'las' }]);
	expect(marked('voy casa', 'voy casa', 'voy a casa')).toEqual([{ text: 'casa', right: 'a casa' }]);
});

it('marks a mistake made twice in both places', () => {
	const { segments } = markMistakes('la dos, la tres', [fix('la', 'las'), fix('la', 'las')]);
	expect(segments.filter(({ right }) => right)).toHaveLength(2);
});

it('does not strike out what may be right', () => {
	for (const [text, wrong] of [
		['Quiero la leche a la dos', 'la'],
		['Hola, soy Ana', 'a'],
		['Hola', 'que']
	] as const) {
		const correction = fix(wrong, 'x');
		expect(markMistakes(text, [correction])).toEqual({ segments: [{ text }], rest: [correction] });
	}
});

it('works in a language without spaces', () => {
	expect(markMistakes('私は学生てす', [fix('てす', 'です')]).segments).toEqual([
		{ text: '私は学生' },
		{ text: 'てす', right: 'です' }
	]);
});
