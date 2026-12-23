import { expect, it } from 'vitest';
import { saidThemselves } from './shown.ts';

const conversation = [
	{ author: 'teacher' as const, text: 'It helps to say:\n\n> **No entiendo.**\n> **¿Puede repetir, por favor?**' },
	{ author: 'learner' as const, text: 'No entiendo. ¿puede repetir por favor? Buenos días' },
	{ author: 'teacher' as const, text: 'And at the bakery? They speak fast.' },
	{ author: 'learner' as const, text: 'Perdón,' },
	{ author: 'learner' as const, text: 'no entiendo!' }
];

it('counts what the learner remembered, not what they copied', () => {
	expect(saidThemselves('¿Puede repetir, por favor?', conversation)).toBe(false);
	expect(saidThemselves('Buenos dias', conversation)).toBe(true);
	expect(saidThemselves('No entiendo', conversation)).toBe(true);
	expect(saidThemselves('no entiendo', conversation.slice(0, 2))).toBe(false);
	expect(saidThemselves('Buenos días', conversation, 2)).toBe(false);
});

it('does not count what the learner has not written', () => {
	for (const words of ['Hasta luego', 'They speak fast', 'dias no', 'entiend', '…', ''])
		expect(saidThemselves(words, conversation)).toBe(false);
});
