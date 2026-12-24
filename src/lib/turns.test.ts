import { describe, expect, it } from 'vitest';
import { LEVELS } from './levels.ts';
import { beganBefore, GONE, PATIENCE, Turns, type Teacher } from './turns.ts';

/**
 * Sequences of 40 milliseconds each: how loud it was from a to z, and a capital where there was a
 * voice. These are taken from voices of a computer, which say what stands next to them.
 */
const THINKING = 'QtWXXT' + 'a'.repeat(18) + 'oUWXWUWVD' + 'a'.repeat(16) + 'eUUQjsUPdWXWWVAcVUOdrVUVXWVrkd'; // Yo… quiero… un café, por favor.
const WEEKEND = 'WYWrpoWXXQWxrwWWSXXRnWXUOVXXVXXVOb' + 'a'.repeat(28) + 'hnoVYXUpOaXXXWTTXUsqaVXWXWUMania'; // Ich habe am Wochenende… Fußball gespielt.
const YES = 'gorsXXVN'; // Sí.
/** What the microphone hears of the teacher, once the browser has taken out most of it. */
const TEACHER = 'EfHGFFdEHHIGfeFGHHGFEcbEGHIHGFdeFGHGFEbcEFGHGGFE';
const DOOR = 'zyvsqomkigec';
const COUGH = 'yxwustvusqomkh';
/** Mostly breath, with a voice for a moment at a time: hahaha. */
const LAUGH = 'pqXXrpWXVrqWWsqVWrqVUqpTUpo';
const HUM = 'NPPPPPPPNM'; // Mhm.

const quiet = (seconds: number, letter = 'a') => letter.repeat(seconds * 25);
/** The same from further away. */
const quieter = (sequence: string, by: number) =>
	sequence.replace(/[a-z]/gi, (one) => {
		const at = Math.max(0, one.toLowerCase().charCodeAt(0) - 97 - by);
		const letter = String.fromCharCode(97 + at);
		return one === one.toLowerCase() ? letter : letter.toUpperCase();
	});

/** Everything that happens, and after how many seconds. */
function listen(turns = new Turns('A1')) {
	let moments = 0;
	const happened: string[] = [];
	const during = (teacher: Teacher, sequence: string) => {
		for (const one of sequence) {
			const level = (one.toLowerCase().charCodeAt(0) - 97) / 26 + 0.01;
			const what = turns.hear({ level, hasVoice: one !== one.toLowerCase() }, moments * 40, teacher);
			moments++;
			if (what) happened.push(`${what} ${(moments / 25).toFixed(1)}`);
		}
		return here;
	};
	const here = { during, happened, turns };
	return here;
}
const kinds = (happened: string[]) => happened.map((one) => one.split(' ')[0]);

describe('somebody who speaks', () => {
	it('is heard to the end, however long they think in between', () => {
		const { happened } = listen()
			.during('silent', quiet(1) + THINKING)
			.during('silent', quiet(5));
		// "Yo…" and "quiero…" are looked at while they think, and nothing comes of it.
		expect(happened).toEqual([
			...['begun 1.2', 'paused 1.6', 'resumed 2.1', 'paused 2.6', 'resumed 3.1'],
			...['paused 4.5', 'over 6.1']
		]);
	});

	it('is looked at soon, but not between two words', () => {
		for (const { pause, over } of Object.values(PATIENCE)) {
			expect(pause).toBeGreaterThanOrEqual(300);
			expect(pause).toBeLessThanOrEqual(350);
			// What they have said has to be written down by then, or it is sent twice.
			expect(over - pause).toBeGreaterThanOrEqual(900);
		}
	});

	it('may go on after it looked as if they were done', () => {
		const { happened } = listen().during('silent', quiet(1) + WEEKEND + quiet(5));
		expect(kinds(happened)).toEqual(['begun', 'paused', 'resumed', 'paused', 'over']);
	});

	it('is waited for longer the less they know', () => {
		const over = LEVELS.map((level) => {
			const { happened } = listen(new Turns(level)).during('silent', quiet(1) + YES + quiet(6));
			expect(kinds(happened)).toEqual(['begun', 'paused', 'over']);
			return Number(happened.at(-1)?.split(' ')[1]);
		});
		expect(over).toEqual(over.toSorted((a, b) => b - a));
		// Even beginners are not kept waiting for long.
		expect(Math.max(...over)).toBeLessThan(4);
	});

	it('is heard when they speak from the first moment', () => {
		for (const said of [THINKING, WEEKEND, YES]) {
			const { happened } = listen().during('silent', said + quiet(6));
			expect(kinds(happened)[0]).toBe('begun');
			expect(kinds(happened).at(-1)).toBe('over');
			// That long before it is noticed, what they say is kept.
			expect(Number(happened[0]?.split(' ')[1])).toBeLessThan(beganBefore('silent'));
		}
	});

	it('is heard when they speak quietly, or where it is never quiet', () => {
		const far = listen().during('silent', quiet(1) + quieter(THINKING, 9) + quiet(5));
		const all = ['begun', 'paused', 'resumed', 'paused', 'resumed', 'paused', 'over'];
		expect(kinds(far.happened)).toEqual(all);
		const fan = [...THINKING].map((one) => (one.toLowerCase() < 'j' ? 'j' : one)).join('');
		const near = listen().during('silent', quiet(4, 'j') + fan + quiet(5, 'j'));
		expect(kinds(near.happened)).toEqual(all);
	});

	it('is nobody when only something falls down', () => {
		const { happened } = listen().during('silent', quiet(1) + DOOR + quiet(1) + COUGH + quiet(3) + 'tatata' + quiet(2));
		expect(happened).toEqual([]);
	});

	it('has said nothing yet when they only laugh, or when something falls down', () => {
		for (const [sound, hasWords] of [[LAUGH, false], [COUGH + 'SR', false], [YES, true], [THINKING, true], [LAUGH + WEEKEND, true]] as const)
			expect(listen().during('silent', quiet(1) + sound + quiet(0.2)).turns.hasWords).toBe(hasWords);
	});

	it('begins anew after a laugh', () => {
		const { during, happened, turns } = listen().during('silent', quiet(1) + LAUGH + quiet(3) + YES);
		expect(kinds(happened)).toEqual(['begun', 'paused', 'over', 'begun']);
		expect(turns.hasWords).toBe(true);
		during('silent', quiet(3) + LAUGH);
		expect(turns.hasWords).toBe(false);
	});

	it('is not waited for while something hisses', () => {
		const { happened } = listen().during('silent', quiet(1) + YES + 'p'.repeat(125));
		expect(kinds(happened)).toEqual(['begun', 'paused', 'over']);
	});

	it('is not taken to speak when the microphone has only just begun', () => {
		const turns = new Turns('A1');
		const nothing = { level: 0, hasVoice: false };
		for (let at = 0; at < 20; at++) expect(turns.hear(nothing, at * 40, 'silent')).toBeNull();
		expect(listen(turns).during('silent', quiet(2, 'k')).happened).toEqual([]);
	});
});

describe('the teacher', () => {
	const talks = (seconds: number) => TEACHER.repeat(seconds).slice(0, seconds * 25);

	it('does not interrupt itself, even where it comes back loudly', () => {
		expect(listen().during('speaking', talks(20)).happened).toEqual([]);
		const loud = [...talks(20)].map((one) => String.fromCharCode(one.charCodeAt(0) + 11)).join('');
		expect(listen().during('speaking', loud).happened).toEqual([]);
	});

	it('is not interrupted by a cough, a door, a laugh or an "mhm"', () => {
		const noises = ['STSqTS', DOOR, COUGH, LAUGH, HUM];
		const { happened, turns } = listen().during('speaking', talks(4) + noises.map((one) => one + talks(2)).join(''));
		expect(happened).toEqual([]);
		expect(turns.state).toBe('silent');
	});

	it('is interrupted by somebody who speaks', () => {
		const { happened, turns } = listen().during('speaking', talks(4) + 'STU');
		// It gets quieter before anybody knows.
		expect(turns.isSuspected).toBe(true);
		listenOn();
		function listenOn() {
			for (const [index, one] of [...WEEKEND].entries()) {
				const level = (one.toLowerCase().charCodeAt(0) - 97) / 26;
				const what = turns.hear({ level, hasVoice: one !== one.toLowerCase() }, (103 + index) * 40, index > 14 ? 'silent' : 'speaking');
				if (what) happened.push(what);
			}
		}
		expect(happened[0]).toBe('begun');
		expect(turns.isSuspected).toBe(false);
	});

	it('is still interrupted after they have said "mhm"', () => {
		const { happened } = listen().during('speaking', talks(4) + 'STSqTS' + talks(1) + WEEKEND.slice(0, 20));
		expect(kinds(happened)).toEqual(['begun']);
	});

	it('interrupts itself only once when it gets louder', () => {
		const louder = [...talks(20)].map((one) => String.fromCharCode(one.charCodeAt(0) + 8)).join('');
		const { during, happened, turns } = listen().during('speaking', talks(4));
		for (const one of louder.slice(0, 25)) if (!happened.length) during('speaking', one);
		expect(kinds(happened)).toEqual(['begun']);
		// What was heard is what the teacher was saying.
		turns.mistake();
		during('speaking', louder);
		expect(kinds(happened)).toEqual(['begun']);
	});

	it('takes its turn, and what they have said before is over', () => {
		const { happened } = listen()
			.during('silent', quiet(1) + YES + quiet(1))
			.during('busy', quiet(0.6))
			.during('speaking', talks(3))
			.during('silent', quiet(1) + YES + quiet(1));
		expect(kinds(happened)).toEqual(['begun', 'paused', 'begun', 'paused']);
	});

	it('may be told that they were not done before it has begun', () => {
		const { happened } = listen()
			.during('silent', quiet(1) + YES + quiet(1))
			.during('busy', quiet(0.4) + YES);
		expect(kinds(happened)).toEqual(['begun', 'paused', 'resumed']);
	});
});

describe('nobody', () => {
	it('is waited for only so long', () => {
		const { happened } = listen().during('silent', quiet(GONE / 1000 - 1));
		expect(happened).toEqual([]);
		expect(listen().during('silent', quiet(GONE / 1000 + 1)).happened).toEqual(['gone 40.0']);
	});

	it('is missed while the teacher speaks or thinks', () => {
		const { happened } = listen()
			.during('busy', quiet(GONE / 1000))
			.during('speaking', quiet(GONE / 1000))
			.during('silent', quiet(GONE / 1000 - 1));
		expect(happened).toEqual([]);
	});
});
