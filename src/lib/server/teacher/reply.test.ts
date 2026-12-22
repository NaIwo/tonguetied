import { expect, it, vi } from 'vitest';
import { parseReply } from './reply.ts';

const correction = { wrong: 'son la una', right: 'es la una', why: 'One hour.' };
const whole = `<title>The time</title>\n<mistakes>${JSON.stringify([correction])}</mistakes>\n**Es** la una <3`;

it('reads the title, the corrections and the text', () => {
	expect(parseReply(whole)).toEqual({
		title: 'The time',
		corrections: [correction],
		text: '**Es** la una <3'
	});
	expect(parseReply('Hola')).toEqual({ title: null, corrections: [], text: 'Hola' });
});

it('never shows a part of a tag while the reply is being written', () => {
	for (let end = 0; end <= whole.length; end++)
		expect(parseReply(whole.slice(0, end)).text).not.toMatch(/<[tm/]|title|wrong/);
});

it('ignores corrections it cannot use', () => {
	const log = vi.spyOn(console, 'error').mockImplementation(() => {});
	expect(parseReply('<mistakes>[oops</mistakes>Hola', true)).toMatchObject({ corrections: [], text: 'Hola' });
	expect(log).toHaveBeenCalledOnce();
	const odd = [correction, { wrong: 'a' }, null, { ...correction, right: correction.wrong }];
	expect(parseReply(`<mistakes>${JSON.stringify(odd)}</mistakes>`).corrections).toEqual([correction]);
	expect(parseReply('<mistakes>{}</mistakes>').corrections).toEqual([]);
	log.mockRestore();
});
