import { expect, it, vi } from 'vitest';
import { isWhole, parseReply } from './reply.ts';

const correction = { wrong: 'son la una', right: 'es la una', why: 'One hour.' };
const whole = `<title>The time</title>\n<mistakes>${JSON.stringify([correction])}</mistakes>\n<reply>**Es** la una <3</reply>`;

it('reads the title, the corrections and the text', () => {
	expect(parseReply(whole)).toEqual({
		title: 'The time',
		corrections: [correction],
		text: '**Es** la una <3'
	});
	expect(parseReply('<reply>Hola')).toEqual({ title: null, corrections: [], text: 'Hola' });
});

it('never shows a part of a tag while the reply is being written', () => {
	for (let end = 0; end <= whole.length; end++)
		expect(parseReply(whole.slice(0, end)).text).not.toMatch(/<[tmr/]|title|wrong|reply/);
});

it('keeps the notes the model makes for itself from the learner', () => {
	const notes = `Clear topic. Keep short.\n${whole}\nDone.`;
	for (let end = 0; end <= notes.length; end++)
		expect(parseReply(notes.slice(0, end)).text).not.toMatch(/topic|Done/);
	expect(parseReply(notes, true)).toEqual(parseReply(whole, true));
});

it('shows an answer without the tag once it is finished', () => {
	expect(parseReply('<title>A</title>\nHola').text).toBe('');
	expect(parseReply('<title>A</title>\nHola', true)).toMatchObject({ title: 'A', text: 'Hola' });
	expect(parseReply('Hola', true).text).toBe('Hola');
	expect(parseReply('Hola\n<title>A</title>\n<mistakes>[]</mistakes>', true)).toMatchObject({ title: 'A', text: 'Hola' });
});

it('knows how it begins, and never shows that', () => {
	const acted = whole.replace('<reply>', '<tone>[Amused]</tone>\n<reply>');
	expect(parseReply(acted)).toEqual({ ...parseReply(whole), tone: 'amused' });
	for (let end = 0; end <= acted.length; end++)
		expect(parseReply(acted.slice(0, end)).text).not.toMatch(/tone|mused/);
	expect(parseReply('<tone>amused</tone>\nHola', true)).toMatchObject({ tone: 'amused', text: 'Hola' });
	expect(parseReply(whole.replace('<reply>', '<tone>♪</tone><reply>'))).toEqual(parseReply(whole));
});

it('never shows a cue that is in the wrong place', () => {
	const odd = whole.replace('<reply>', '<reply><tone>amused</tone>\n').replace('la una <3', 'la <tone>sad</tone>una <3');
	for (let end = 0; end <= odd.length; end++)
		expect(parseReply(odd.slice(0, end)).text).not.toMatch(/tone|mused|sad|<t/);
	expect(parseReply(odd, true)).toEqual(parseReply(whole, true));
});

it('never shows where it is going, nor a second try', () => {
	const planned = `<plan>What else?</plan>\n${whole}`;
	expect(parseReply(planned)).toEqual(parseReply(whole));
	expect(parseReply('<plan>What else?</plan>\nHola', true).text).toBe('Hola');
	const twice = '<reply>Un café. No, dos.</reply>\n\nLet me do that again.\n\n<reply>Dos cafés.</reply>\n<title>A</title>';
	for (let end = 0; end <= twice.length; end++)
		expect(parseReply(twice.slice(0, end)).text).not.toMatch(/again|Dos|reply/);
	// What was heard first is what was said.
	expect(parseReply(twice, true)).toMatchObject({ title: 'A', text: 'Un café. No, dos.' });
});

it('ignores corrections it cannot use', () => {
	const log = vi.spyOn(console, 'error').mockImplementation(() => {});
	expect(parseReply('<mistakes>[oops</mistakes><reply>Hola</reply>', true)).toMatchObject({ corrections: [], text: 'Hola' });
	expect(log).toHaveBeenCalledOnce();
	const odd = [correction, { wrong: 'a' }, null, { ...correction, right: correction.wrong }];
	expect(parseReply(`<mistakes>${JSON.stringify(odd)}</mistakes>`).corrections).toEqual([correction]);
	expect(parseReply('<mistakes>{}</mistakes>').corrections).toEqual([]);
	log.mockRestore();
});

it('finds the corrections when the wrong tag closes them', () => {
	const slip = whole.replace('</mistakes>', '</reply>');
	const [header = '', reply = ''] = slip.split('\n<reply>');
	expect(parseReply(slip, true)).toEqual(parseReply(whole, true));
	expect(parseReply(`<reply>${reply}\n${header}`, true)).toEqual(parseReply(whole, true));
	for (let end = 0; end <= slip.length; end++)
		expect(parseReply(slip.slice(0, end)).text).not.toMatch(/title|wrong|reply/);
});

it('knows which mistakes matter less', () => {
	const written = [{ ...correction, small: true }, { ...correction, small: 'no' }];
	expect(parseReply(`<mistakes>${JSON.stringify(written)}</mistakes>`).corrections).toEqual([
		{ ...correction, small: true },
		correction
	]);
});

it('finds the title and the corrections after a reply that is read out', () => {
	const { title, corrections, text } = parseReply(whole);
	const [header, reply] = whole.split('<reply>');
	const spoken = `<reply>${reply}\n${header}`;
	expect(parseReply(spoken, true)).toEqual({ title, corrections, text });
	for (let end = 0; end <= spoken.length; end++) {
		expect(parseReply(spoken.slice(0, end)).text).not.toMatch(/<[tmr/]|title|wrong|reply/);
		expect(isWhole(spoken.slice(0, end))).toBe(end >= '<reply>'.length + (reply?.length ?? 0));
	}
	// The teacher has forgotten to say where the reply ends.
	const open = spoken.replace('</reply>', '');
	expect(parseReply(open, true)).toEqual({ title, corrections, text });
});
