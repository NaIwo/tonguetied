import { eq } from 'drizzle-orm';
import { beforeAll, expect, it } from 'vitest';
import { findUnit, UNITS } from '../path.ts';
import { db, migrate } from './db.ts';
import { currentLearner } from './learner.ts';
import { chooseUnit, getPath, recordEvidence, setUnitState, type Evidence } from './path.ts';
import { canDos } from './schema.ts';
import { createUser, setLearningLanguage, setLevel, setNativeLanguage } from './users.ts';

const DAY = 24 * 60 * 60_000;
beforeAll(migrate);

async function newLearner(name: string) {
	const user = await createUser(name, 'good-password');
	if (!user) throw new Error('username taken');
	await setLearningLanguage(user.id, 'es');
	await setNativeLanguage(user.id, 'pl');
	await setLevel(user.id, 'es', 'A1');
	return (await currentLearner(user.id))!;
}
const wrote = (can: number): Evidence => ({ unit: 'first-words', can, how: 'produced', right: true });

it('has units with ids of their own and grammar for every language', () => {
	expect(new Set(UNITS.map(({ id }) => id)).size).toBe(UNITS.length);
	for (const { grammar, can } of UNITS) {
		expect(Object.keys(grammar).sort()).toEqual(['de', 'en', 'es', 'fr', 'it']);
		expect(can.length).toBeGreaterThan(0);
	}
});

it('goes on once everything in a unit has been shown twice', async () => {
	const learner = await newLearner('path-steps');
	const now = Date.now();
	expect((await getPath(learner)).unit?.id).toBe('first-words');
	await recordEvidence(learner.courseId, [wrote(0), wrote(1), wrote(2)], now - DAY);
	expect(await getPath(learner)).toMatchObject({ unit: { id: 'first-words' }, shown: [] });
	await recordEvidence(learner.courseId, [wrote(0)], now);
	expect((await getPath(learner)).shown).toEqual([0]);
	await recordEvidence(learner.courseId, [wrote(1), wrote(2)], now);
	const { unit, states, due } = await getPath(learner);
	expect(unit?.id).toBe('about-me');
	expect(states.get('first-words')).toBe('done');
	expect(due).toBeNull();
	expect((await getPath(learner, now + 4 * DAY)).due?.unit.id).toBe('first-words');
});

it('waits longer every time, unless it goes wrong', async () => {
	const learner = await newLearner('path-pauses');
	const start = Date.now() - 200 * DAY;
	const record = (day: number, right = true) =>
		recordEvidence(learner.courseId, [{ ...wrote(0), right }], start + day * DAY);
	const dueOn = async () => {
		const [row] = await db.select().from(canDos).where(eq(canDos.courseId, learner.courseId));
		return row?.due && Math.round((row.due.getTime() - start) / DAY);
	};
	const days: (number | null | undefined)[] = [];
	// The one on day 15 comes too early to count.
	for (const day of [0, 1, 4, 13, 15, 40]) {
		await record(day);
		days.push(await dueOn());
	}
	expect(days).toEqual([null, 4, 13, 40, 40, 121]);
	await record(121, false);
	expect(await dueOn()).toBe(122);
	await record(122);
	expect(await dueOn()).toBe(125);
});

it('takes two devices at once', async () => {
	const learner = await newLearner('path-devices');
	const say = () => setUnitState(learner.courseId, 'about-me', 'claimed');
	await Promise.all([say(), say(), say(), say()]);
	expect((await getPath(learner)).states.get('about-me')).toBe('claimed');
});

it('does not take picking for being able to say it', async () => {
	const learner = await newLearner('path-picks');
	const now = Date.now();
	for (let day = 9; day >= 0; day--)
		await recordEvidence(
			learner.courseId,
			[{ unit: 'first-words', can: 0, how: 'picked', right: true }],
			now - day * DAY
		);
	expect((await getPath(learner)).shown).toEqual([]);
	await recordEvidence(learner.courseId, [{ unit: 'first-words', can: 7, how: 'picked', right: true }]);
	await recordEvidence(learner.courseId, [{ unit: 'no-such-unit', can: 0, how: 'picked', right: true }]);
});

it('leaves the choice to the learner', async () => {
	const learner = await newLearner('path-choice');
	await chooseUnit(learner.courseId, 'at-the-cafe');
	expect((await getPath(learner)).unit).toBe(findUnit('at-the-cafe'));
	await setUnitState(learner.courseId, 'at-the-cafe', 'claimed');
	expect((await getPath(learner)).unit?.id).toBe('first-words');
	await setUnitState(learner.courseId, 'first-words', 'skipped');
	expect((await getPath(learner)).unit?.id).toBe('about-me');
	await setUnitState(learner.courseId, 'first-words', null);
	expect((await getPath(learner)).unit?.id).toBe('first-words');
});
