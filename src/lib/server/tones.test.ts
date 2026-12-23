import { describe, expect, it } from 'vitest';
import { takeCues, toneIn, withoutCues } from './tones.ts';

const TEXT = 'Marco esce. [annoyed] «Ancora?» dice [half-asleep], e poi:\n[sighs]\n\n— [a little sad] Va bene. [he slams the door, loudly]\n\nFine […] qui [2].';

describe('cues', () => {
	it('are taken out, with where they were', () => {
		const { text, cues } = takeCues(TEXT);
		expect(text).toBe('Marco esce. «Ancora?» dice, e poi:\n— Va bene.\n\nFine […] qui [2].');
		expect(cues.map(({ start, tone }) => [tone, text.slice(start, start + 4)])).toEqual([
			['annoyed', '«Anc'],
			['half asleep', ', e '],
			['sighs', '— Va'],
			['a little sad', 'Va b']
		]);
	});
	it('are taken out also when they are written in an odd way, and nothing else is', () => {
		const { text, cues } = takeCues('[sighs…] Va bene. [sad / tired] No. [annoyed!] Basta. […] [12] [?]');
		expect(text).toBe('Va bene. No. Basta. […] [12] [?]');
		expect(cues.map(({ tone }) => tone)).toEqual(['sighs', 'sad tired', 'annoyed']);
	});
	it('never show while the text is being written', () => {
		for (let end = 0; end <= TEXT.length; end++)
			expect(withoutCues(TEXT.slice(0, end))).not.toMatch(/\[[a-z]|annoy|sigh|slam|sad|asleep/);
	});
	it('have to be something a voice may know', () => {
		expect(toneIn(' [Half-amused] ')).toBe('half amused');
		expect(toneIn('sad / tired…')).toBe('sad tired');
		for (const odd of ['', 'he slams the door loudly', 'triste, molto', '♪']) expect(toneIn(odd)).toBe('');
	});
});
