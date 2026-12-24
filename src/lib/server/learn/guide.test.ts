import { and, eq } from 'drizzle-orm';
import { beforeAll, beforeEach, expect, it, vi } from 'vitest';
import type { Asked } from '../../exercises/ask.ts';
import { findUnit } from '../../path.ts';
import { listBelongings } from '../belongings.ts';
import { listBegun } from '../begun.ts';
import { clockIn } from '../day.ts';
import { db, migrate } from '../db.ts';
import { jobFinished } from '../jobs.ts';
import { changeSettings, currentLearner, type Learner } from '../learner.ts';
import { knownSoFar, setFollowPath, startPathAgain } from '../path.ts';
import { answerExercise, exercisesOf, readRound, roundJob } from '../practice/rounds.ts';
import { unseenIn } from '../practice/shown.ts';
import { beginRound } from '../practice/writer.ts';
import { exercises, guides, mistakes, rounds, users } from '../schema.ts';
import { createUser, setLearningLanguage, setLevel, setModels, setNativeLanguage } from '../users.ts';
import { ensureGuide, getDone, nextStep } from '../ways.ts';
import { watchWork } from '../works.ts';
import { addParts, dropUnseenGuides, findGuide, guideJob, passPart, placeOfGuide, repeatGuide, roundOfGuide, settleGuide } from './store.ts';
import { describeTaught, listTaught, taughtIn } from './taught.ts';
import { askForGuide } from './writer.ts';

const UNIT = findUnit('first-words')!;
let sam: Learner;
const learnerOf = async (id: string) => (await currentLearner(id))!;
beforeAll(migrate);
beforeEach(async () => {
	await db.delete(users);
	const user = await createUser('Sam', 'good-password');
	await setLearningLanguage(user!.id, 'es');
	await setNativeLanguage(user!.id, 'pl');
	await setLevel(user!.id, 'es', 'A1');
	sam = await learnerOf(user!.id);
});

const guideNow = async () => (await findGuide(sam.courseId, UNIT.id))!;
async function write() {
	const guide = (await askForGuide(sam, UNIT))!;
	await jobFinished(guideJob(guide.id));
	return guideNow();
}
const lookAt = async () => {
	const guide = await guideNow();
	const shown = await readRound(await roundOfGuide(guide));
	return { guide, shown, place: placeOfGuide(guide, shown).place };
};
const RIGHT: Record<string, string> = {
	...{ '¡Hola!': 'Hello!', '¡Adiós!': 'Goodbye!', 'Me llamo Ana.': 'My name is Ana.' },
	'¿Cómo te llamas?': 'What is your name?'
};
function rightFor(asked: Asked) {
	if (asked.kind === 'question') return RIGHT[asked.question]!;
	if (asked.kind === 'build') return asked.meaning.includes('Ana') ? 'Me llamo Ana' : 'Cómo te llamas';
	if (asked.kind !== 'reply') return 'llamas';
	return asked.lines.length ? 'Me llamo Ana.' : asked.situation.includes('friend') ? '¡Hola!' : 'Me llamo Ana.';
}
/** Does what comes next, and right, unless told otherwise. */
async function goOn(answer?: string) {
	const { guide, shown, place } = await lookAt();
	if (place.at === 'part') await passPart(guide, place.part);
	if (place.at === 'question') {
		const one = shown.find(({ number }) => number === place.number)!;
		if (one.result) throw new Error('It is answered');
		const { asked } = one;
		await answerExercise(await roundOfGuide(guide), place.number, answer ?? rightFor(asked));
	}
	await settleGuide(guide);
	return (await lookAt()).place;
}

it('is written once, however often it is asked for', async () => {
	const [one, other] = await Promise.all([askForGuide(sam, UNIT), askForGuide(sam, UNIT)]);
	expect(one!.id).toBe(other!.id);
	await jobFinished(guideJob(one!.id));
	const { parts } = await guideNow();
	expect(parts.map((part) => part.is)).toEqual(['phrases', 'phrases', 'rule', 'talk']);
	// Beginners pick, whatever they do in other exercises.
	expect(await roundOfGuide(one!)).toMatchObject({ mode: 'choose', unit: UNIT.id, guideId: one!.id });
	expect((await askForGuide(sam, UNIT))!.id).toBe(one!.id);
	expect(await db.$count(guides)).toBe(1);
	expect(await watchWork('guide', one!.id, true)).toEqual({ making: null, failure: null });
});

it('leads through all of it, and is behind them then', async () => {
	await write();
	expect((await lookAt()).place).toEqual({ at: 'part', part: 0 });
	const places: string[] = [];
	for (let place = await goOn(); place.at !== 'end'; place = await goOn()) places.push(`${place.at}`);
	expect(places.filter((at) => at === 'part')).toHaveLength(3);
	expect((await getDone(sam.courseId, UNIT.id)).learn).toEqual(expect.any(Date));
	// It is no practice, and nothing they have shown on their own.
	expect((await getDone(sam.courseId, UNIT.id)).practice).toBeNull();
	expect(await nextStep(sam, 'learn', UNIT.id)).toMatchObject({ way: 'lesson', turn: null });
	expect(await listBelongings(sam)).toMatchObject({ things: ['1 guided lesson'] });
});

it('brings back once what went wrong, and keeps no mistake of it', async () => {
	await write();
	await goOn();
	expect(await goOn('Hello!')).toMatchObject({ at: 'question', part: 0 });
	const { shown } = await lookAt();
	expect(shown.filter(({ isAgain }) => isAgain)).toMatchObject([{ stage: 0, result: null }]);
	await goOn();
	expect(await goOn()).toEqual({ at: 'part', part: 1 });
	expect(await db.$count(mistakes)).toBe(0);
});

it('goes on only from the part that is open', async () => {
	const guide = await write();
	await passPart(guide, 1);
	expect((await guideNow()).seen).toBe(0);
	await Promise.all([passPart(guide, 0), passPart(guide, 0)]);
	expect((await guideNow()).seen).toBe(1);
	await passPart(guide, 9);
	expect((await guideNow()).seen).toBe(1);
});

it('says what they have been shown, and nothing that they have not', async () => {
	await write();
	expect(await taughtIn(sam.courseId, UNIT.id)).toBeNull();
	expect(await listTaught(sam.courseId)).toEqual([]);
	await goOn();
	const first = (await taughtIn(sam.courseId, UNIT.id))!;
	expect(first).toMatchObject({ unit: UNIT.id, rule: null, lines: [], isOver: false });
	expect(first.phrases.map(({ text }) => text)).toEqual(['¡Hola!', '¡Adiós!']);
	expect(describeTaught(first)).toBe('Phrases:\n- ¡Hola! = Hello! (To anybody, at any time.)\n- ¡Adiós! = Goodbye! (When you leave for longer.)');
	while ((await goOn()).at !== 'end');
	const [all] = await listTaught(sam.courseId);
	expect(all).toMatchObject({ isOver: true, rule: { title: 'I or you' } });
	expect(all!.phrases).toHaveLength(4);
	expect(describeTaught(all!)).toContain('The rule: I or you. The ending says who: me llamo is about you');
	expect(describeTaught(all!)).toContain('Sam: Me llamo Ana.');

	// Whoever does it again has still seen it all.
	await repeatGuide(await guideNow());
	expect((await lookAt()).place).toEqual({ at: 'part', part: 0 });
	expect((await lookAt()).shown.every(({ result }) => result === null)).toBe(true);
	expect((await taughtIn(sam.courseId, UNIT.id))!.phrases).toHaveLength(4);
	expect((await getDone(sam.courseId, UNIT.id)).learn).not.toBeNull();
});

it('is there for whoever comes before it is written, and is over once they are through', async () => {
	await setModels(sam.userId, 'opus', 'slow-guide');
	const guide = (await askForGuide(sam, UNIT))!;
	await vi.waitFor(async () => expect((await guideNow()).parts).toHaveLength(1), 4000);
	await goOn();
	while ((await lookAt()).place.at === 'question') await goOn();
	expect((await lookAt()).place).toEqual({ at: 'wait' });
	expect((await guideNow()).finishedAt).toBeNull();
	await jobFinished(guideJob(guide.id));
	expect((await lookAt()).place).toEqual({ at: 'part', part: 1 });
}, 10_000);

it('can be answered wrongly while more of it is being added', async () => {
	const guide = await write();
	await passPart(guide, 0);
	const round = await roundOfGuide(guide);
	const stage = { part: guide.parts[1]!, exercises: (await exercisesOf(round.id)).slice(0, 1) };
	for (let time = 0; time < 12; time++) {
		await db.update(exercises).set({ answer: null, result: null, answeredAt: null }).where(eq(exercises.number, 1));
		await Promise.all([addParts(guide, [stage]), answerExercise(round, 1, 'nonsense'), addParts(guide, [stage])]);
	}
	const numbers = (await lookAt()).shown.map(({ number }) => number);
	expect(new Set(numbers).size).toBe(numbers.length);
	expect((await guideNow()).parts).toHaveLength(4 + 24);
});

it('is not ended by the one that it has replaced', async () => {
	const old = await write();
	await dropUnseenGuides(sam.courseId);
	const guide = await write();
	expect(guide.id).not.toBe(old.id);
	while ((await lookAt()).place.at !== 'end') await goOn();
	await db.update(guides).set({ finishedAt: null });
	await settleGuide(old, true);
	expect((await guideNow()).finishedAt).toBeNull();
	await settleGuide(guide, true);
	expect((await guideNow()).finishedAt).not.toBeNull();
});

it('says that it could not be written, and tries again', async () => {
	const log = vi.spyOn(console, 'error').mockImplementation(() => {});
	await setModels(sam.userId, 'opus', 'no-guide');
	const guide = await write();
	expect(guide.parts).toEqual([]);
	expect((await watchWork('guide', guide.id, false)).failure).not.toBeNull();
	await settleGuide(guide);
	expect((await guideNow()).finishedAt).toBeNull();
	await setModels(sam.userId, 'opus', 'sonnet');
	expect((await write()).parts).toHaveLength(4);
	expect((await guideNow()).id).toBe(guide.id);
	log.mockRestore();
});

it('asks once more for the rest when the answer ends too early', async () => {
	const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
	await setModels(sam.userId, 'opus', 'half-a-guide');
	const guide = await write();
	expect(guide.parts.map((part) => part.is)).toEqual(['phrases', 'phrases', 'rule', 'talk']);
	const { shown } = await lookAt();
	expect(shown.map(({ number }) => number)).toEqual(shown.map((_, index) => index + 1));
	expect([...new Set(shown.map(({ stage }) => stage))]).toEqual([0, 1, 2, 3]);
	log.mockRestore();
});

it('is written ahead for the topic they are on, and not for whoever has gone past it', async () => {
	await ensureGuide(sam);
	const guide = await guideNow();
	await jobFinished(guideJob(guide.id));
	// Nobody has seen it, so it is no news and nothing they are in the middle of.
	expect(await listBegun(sam, clockIn('UTC'))).toEqual([]);
	await db.delete(guides);
	await db.insert(rounds).values({ courseId: sam.courseId, unit: UNIT.id, mode: 'type', finishedAt: new Date() });
	await ensureGuide(sam);
	expect(await db.$count(guides)).toBe(0);
	// They can still have it.
	expect(await write()).toMatchObject({ unit: UNIT.id });
	await db.delete(guides);
	await db.delete(rounds);
	await setFollowPath(sam.userId, false);
	await ensureGuide(await learnerOf(sam.userId));
	expect(await db.$count(guides)).toBe(0);
});

it('is something they are in the middle of once they have begun it', async () => {
	await write();
	await goOn();
	expect(await listBegun(sam, clockIn('UTC'))).toMatchObject([{ way: 'learn', href: `/learn/${UNIT.id}` }]);
});

it('is written again for other settings, unless they have begun it', async () => {
	await write();
	await changeSettings(sam.userId, () => setLevel(sam.userId, 'es', 'A2'));
	expect(await db.$count(guides)).toBe(0);
	await write();
	await goOn();
	await changeSettings(sam.userId, () => setLevel(sam.userId, 'es', 'A1'));
	expect(await db.$count(guides)).toBe(1);
});

it('begins again with the path, and nothing is written twice', async () => {
	const guide = await write();
	while ((await goOn()).at !== 'end');
	await startPathAgain(sam.courseId);
	expect(await guideNow()).toMatchObject({ id: guide.id, seen: 0, finishedAt: null });
	expect((await lookAt()).shown.every(({ result }) => result === null)).toBe(true);
	expect(await taughtIn(sam.courseId, UNIT.id)).toBeNull();
	const [round] = await db.select().from(rounds).where(and(eq(rounds.courseId, sam.courseId), eq(rounds.guideId, guide.id)));
	expect(round!.unit).toBe(UNIT.id);
});

it('is all that the exercises after it are made of', async () => {
	await write();
	for (let steps = 0; (await goOn()).at !== 'end' && steps < 40; steps++);
	const { taught, known } = { taught: await listTaught(sam.courseId), known: (await knownSoFar(sam, UNIT))! };
	expect(taught[0]?.isOver).toBe(true);
	// What Claude writes here is about other things, and gets dropped.
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	const id = (await beginRound(sam, { about: '', kind: null, mode: 'choose', length: 6 }))!;
	await jobFinished(roundJob(id));
	expect(warn).toHaveBeenCalled();
	const written = await exercisesOf(id);
	expect(written).toHaveLength(6);
	for (const one of written) expect(unseenIn(one, { known, language: 'es', names: ['Sam'] })).toEqual([]);
});
