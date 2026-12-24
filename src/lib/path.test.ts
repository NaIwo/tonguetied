import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import { LEVELS } from './levels.ts';
import { chapterOf, CHAPTERS, chaptersOf, findUnit, toLearner, UNITS, unitsOf } from './path.ts';

const LANGUAGES = ['de', 'en', 'es', 'fr', 'it', 'pl'];
const LEARNED = UNITS.filter(({ reviews }) => !reviews);

/** What there was before the path grew. People have finished these, so they stay as they were. */
const EARLIER =
	`first-words about-me numbers at-the-cafe family-and-friends my-things likes days-and-times my-day buying-food
	around-town getting-around my-home clothes making-plans last-weekend small-talk trips people choosing eating-out
	feeling-ill appointments travelling work-and-study life-at-home looking-ahead childhood what-i-think mishaps
	telling-stories feelings agreeing advice hopes travel-trouble getting-a-job life-changes how-it-works news
	passing-on what-if making-a-case regrets reviews society science-and-technology meetings formal-writing reporting
	numbers-and-trends everyday-idiom presenting between-the-lines changing-tone persuading research-writing
	delicate-talks your-field vivid-stories shades-of-meaning wordplay great-writing many-voices bridging own-voice`.split(/\s+/);

it('says of every unit what it brings, in every language that can be learned', () => {
	expect(new Set(UNITS.map(({ id }) => id)).size).toBe(UNITS.length);
	expect(new Set(UNITS.map(({ title }) => title)).size).toBe(UNITS.length);
	for (const { id, can, words, grammar, sounds } of LEARNED) {
		expect(Object.keys(grammar ?? {}).sort(), id).toEqual(LANGUAGES);
		for (const [language, text] of Object.entries(grammar ?? {}))
			expect(text.split('; ').length, `${id} ${language}`).toBeGreaterThan(1);
		if (sounds) expect(Object.keys(sounds).sort(), id).toEqual(LANGUAGES);
		expect(words?.split('; ').length, id).toBeGreaterThan(1);
		expect(can.length, id).toBeGreaterThan(2);
	}
	const cans = UNITS.flatMap(({ can }) => can);
	expect(new Set(cans).size).toBe(cans.length);
	for (const can of cans) expect(can).toMatch(/^Can [a-z].{1,90}[^.]$/);
});

it('says in one line of its own what each topic is about, the way people read it', () => {
	const goals = UNITS.map(({ goal }) => goal);
	expect(new Set(goals).size).toBe(goals.length);
	for (const goal of goals) {
		expect(goal).toMatch(/^[A-Z].{15,66}\.$/);
		expect(goal).not.toMatch(/\b(Can|unit)\b/);
	}
});

it('is cut into chapters that end by using what is in them', () => {
	for (const { title, goal, level, units } of CHAPTERS) {
		expect(units.length, title).toBeGreaterThanOrEqual(6);
		expect(units.length, title).toBeLessThanOrEqual(8);
		expect(units.map(({ reviews }) => reviews), title).toEqual([
			...units.slice(1).map(() => undefined),
			units.slice(0, -1)
		]);
		expect(goal.length, title).toBeLessThan(96);
		expect(units.every((unit) => unit.level === level && chapterOf(unit).title === title)).toBe(true);
	}
	expect(LEVELS.flatMap(chaptersOf)).toEqual(CHAPTERS);
});

it('has more to learn the higher the level', () => {
	const units = LEVELS.map((level) => unitsOf(level).length);
	expect(units).toEqual([...units].sort((a, b) => a - b));
	expect(units[0]).toBeGreaterThanOrEqual(30);
	const cans = LEVELS.map((level) => unitsOf(level).flatMap(({ can }) => can).length);
	expect(cans).toEqual([...cans].sort((a, b) => a - b));
	// Each level has something about how the language sounds.
	for (const level of LEVELS) expect(unitsOf(level).filter(({ sounds }) => sounds).length, level).toBeGreaterThan(1);
});

it('leaves alone what people have finished', () => {
	const ids = UNITS.map(({ id }) => id);
	expect(ids.filter((id) => EARLIER.includes(id))).toEqual(EARLIER);
	const cans = EARLIER.map((id) => [id, ...findUnit(id)!.can].join('\n')).join('\n');
	expect(createHash('sha256').update(cans).digest('hex')).toBe(
		'be536f16cce014303ba306c6e39c499dddd058fbc50af0f43920c5c1150accd3'
	);
	// Who has not begun yet begins at the same place.
	expect(LEVELS.map((level) => unitsOf(level)[0]?.id)).toEqual([
		...['first-words', 'small-talk', 'telling-stories'],
		...['making-a-case', 'presenting', 'shades-of-meaning']
	]);
});

it('takes understanding for enough where that is the point', () => {
	const about = /^Can (understand|follow|notice|spot|read|recognise|separate|write down)\b/;
	for (const { id, can, understanding = [] } of UNITS)
		expect([id, ...understanding]).toEqual([
			id,
			...can.flatMap((one, place) => (about.test(one) ? [place] : []))
		]);
});

it('knows what nobody can tell from what is written', () => {
	const about = /^Can (say the sounds|perform|play a part)\b|\bpauses\b/;
	for (const { id, can, aloud = [] } of UNITS)
		expect([id, ...aloud]).toEqual([id, ...can.flatMap((one, place) => (about.test(one) ? [place] : []))]);
});

it('talks to the learner about what they can do', () => {
	const cans = Object.fromEntries(UNITS.map(({ id, can }) => [id, can.map(toLearner)]));
	expect(cans['about-me']?.[0]).toBe('Say your name, where you are from and what you do');
	expect(cans['last-weekend']?.[1]).toBe('Ask somebody what they did');
	expect(cans.agreeing?.[2]).toBe('Ask others what they think');
	expect(cans.hopes?.[0]).toBe('Talk about goals and what is needed for them');
	expect(cans.feelings?.[0]).toBe('Say how something makes you feel and why');
	const left = Object.values(cans).flat().filter((can) => /\b(they|them|their|themselves)\b/.test(can));
	expect(left).toHaveLength(3);
});
