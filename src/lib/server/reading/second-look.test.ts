import { expect, it } from 'vitest';
import { withChanges } from './second-look.ts';

const TEXT = '# Il treno\n\nAnna: Ciao! Come stai?\n\nLuca: Ho uno zaino piccolo e un indirizzo.\n\nAnna: A domani!';
const change = (was: string, now: string) => JSON.stringify({ was, now });

it('leaves a text alone that is fine', () => {
	expect(withChanges(TEXT, 'OK')).toBe(TEXT);
	expect(withChanges(TEXT, '')).toBe(TEXT);
});

it('changes the sentence and nothing around it', () => {
	const better = 'Anna: Ciao! Come stai?\n\nLuca: Bene, grazie.\n\n';
	expect(withChanges(TEXT, change('Ho uno zaino piccolo e un indirizzo.', 'Bene, grazie.'))).toContain(better);
	// The name is copied along, or only once.
	expect(withChanges(TEXT, change('Luca: Ho uno zaino piccolo e un indirizzo.', 'Luca: Bene, grazie.'))).toContain(better);
	expect(withChanges(TEXT, change('Luca: Ho uno zaino piccolo e un indirizzo.', 'Bene, grazie.'))).toContain(better);
	expect(withChanges(TEXT, change('Ho uno zaino piccolo e un indirizzo.', 'Luca: Bene, grazie.'))).toContain(better);
	expect(withChanges(TEXT, `Here:\n${change('Come stai?', 'Tutto bene?')},\n${change('A domani!', 'Ciao!')}`)).toBe(
		TEXT.replace('Come stai?', 'Tutto bene?').replace('A domani!', 'Ciao!')
	);
});

it('takes a line out, with who says it', () => {
	const without = withChanges(TEXT, change('Ho uno zaino piccolo e un indirizzo.', ''));
	expect(without).toBe('# Il treno\n\nAnna: Ciao! Come stai?\n\nAnna: A domani!');
});

it('passes over what does not fit', () => {
	expect(withChanges(TEXT, change('Not in it.', 'Something.'))).toBe(TEXT);
	expect(withChanges(TEXT, change('A domani!', 'Parola '.repeat(40)))).toBe(TEXT);
	expect(withChanges(TEXT, '{"was": "A domani!", "now": 7}\n{"was": "A dom')).toBe(TEXT);
	expect(withChanges(TEXT, change('A domani!', '$& $1'))).toContain('Anna: $& $1');
});
