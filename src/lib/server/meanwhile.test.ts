import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { trackUsage, type ClaudeRequest } from './claude.ts';
import { closeDb, db, migrate } from './db.ts';
import { jobFinished, lastFailure } from './jobs.ts';
import { currentLearner, type Learner } from './learner.ts';
import { ensureNotes, notesJob, readNotes, takeNote } from './meanwhile.ts';
import { users } from './schema.ts';
import { createUser, setLearningLanguage, setLevel, setModels, setNativeLanguage } from './users.ts';

const newLearner = async (name: string) => {
	const user = await createUser(name, 'good-password');
	if (!user) throw new Error('username taken');
	await setNativeLanguage(user.id, 'pl');
	await setLearningLanguage(user.id, 'es');
	await setLevel(user.id, 'es', 'A1');
	return (await currentLearner(user.id)) as Learner;
};
const again = async () => (sam = (await currentLearner(sam.userId)) as Learner);
const prepare = async () => {
	await ensureNotes(sam);
	await jobFinished(notesJob(sam.courseId));
};
/** The words that the next notes are about. */
const take = async (count: number) => {
	const taken = [];
	for (let left = count; left > 0; left--) taken.push((await takeNote(sam))?.replace(/\D/g, ''));
	return taken.map(Number);
};
const upTo = (count: number, from = 1) => Array.from({ length: count }, (_, index) => from + index);

let sam: Learner;
let asked: ClaudeRequest[] = [];

beforeAll(async () => {
	await migrate();
	trackUsage((request) => void asked.push(request));
});
beforeEach(async () => {
	await db.delete(users);
	sam = await newLearner('Sam');
	asked = [];
});
afterAll(closeDb);

it('has none until they are written, and then each of them once', async () => {
	expect(await takeNote(sam)).toBeNull();
	await prepare();
	expect(await take(8)).toEqual(upTo(8));
	expect(await take(9)).toEqual([...upTo(8), 1]);
	// Nobody waits for them.
	expect(asked.map(({ isAhead }) => isAhead)).toEqual([true, true]);
	expect(await takeNote(await newLearner('Eva'))).toBeNull();
});

it('gives two pages at once two different ones', async () => {
	await prepare();
	const [one, other] = await Promise.all([takeNote(sam), takeNote(sam)]);
	expect(one).not.toBe(other);
});

it('never shows what is not certain, and does not have it written again', async () => {
	await prepare();
	const all = await Promise.all(upTo(8).map(() => takeNote(sam)));
	expect(all.join()).not.toContain('legend');
	await prepare();
	expect(asked[2]?.prompt).toContain('- **palabra8** is a word.');
	expect(asked[2]?.prompt).toContain('- **Olé** is from a legend.');
});

it('writes more once few are left, which are next, until there are enough', async () => {
	await prepare();
	await take(2);
	await prepare();
	expect(asked).toHaveLength(2);
	await take(1);
	await prepare();
	expect(asked).toHaveLength(4);
	expect(await take(14)).toEqual([...upTo(5, 4), ...upTo(8, 10), 1]);
	for (let rounds = 0; rounds < 12; rounds++) {
		await prepare();
		await take(70);
	}
	const { length } = asked;
	await prepare();
	expect(asked).toHaveLength(length);
	expect(new Set(await take(70)).size).toBe(64);
});

it('begins anew with another level, and not at once after a failure', async () => {
	await prepare();
	await setLevel(sam.userId, 'es', 'B1');
	await again();
	expect(await takeNote(sam)).toBeNull();
	const said = vi.spyOn(console, 'error').mockImplementation(() => {});
	await setModels(sam.userId, 'crash', 'sonnet');
	await again();
	await prepare();
	expect(lastFailure(notesJob(sam.courseId))).toBeTruthy();
	expect(await takeNote(sam)).toBeNull();
	await setModels(sam.userId, 'opus', 'sonnet');
	await again();
	await prepare();
	expect(await takeNote(sam)).toBeNull();
	said.mockRestore();
});

it('leaves out what is not written as a note', () => {
	const good = ['**Burro** to „masło”.', 'Mówi się **ciao**, a nie **pa pa**.', '**Come stai?** znaczy „jak się masz”.'];
	const bad = [
		'Here they are:',
		'**Burro** to nie osioł!',
		'Czy **burro** to osioł?',
		'Did you know that **burro** is butter.',
		'**Burro to „masło”.',
		'**Burro** to **masło.',
		`**Burro** ${'to masło '.repeat(40)}`
	];
	expect(readNotes([...bad, `- ${good[0]}`, `2. ${good[1]}`, good[2]].join('\n\n'))).toEqual(good);
});
