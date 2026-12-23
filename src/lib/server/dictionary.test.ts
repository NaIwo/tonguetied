// What a word means is asked once, but what depends on the sentence for each one.
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { trackUsage } from './claude.ts';
import { closeDb, db, migrate } from './db.ts';
import { learnMeaning } from './dictionary.ts';
import { jobFinished } from './jobs.ts';
import { currentLearner, type Learner } from './learner.ts';
import { addText, deleteText, fillText, getPage } from './reading/store.ts';
import { ensureGlosses, findMeaning, glossJob, lookUp } from './reading/writer.ts';
import { answers, users, words } from './schema.ts';
import { createUser, setLearningLanguage, setLevel, setNativeLanguage } from './users.ts';
import { addWords, deleteWords, listDrafts } from './words/store.ts';
import { completionJob, startCompletion } from './words/writer.ts';

let sam: Learner;
let eva: Learner;
let calls: string[] = [];

async function newLearner(username: string) {
	const user = await createUser(username, 'good-password');
	await setNativeLanguage(user!.id, 'pl');
	await setLearningLanguage(user!.id, 'es');
	await setLevel(user!.id, 'es', 'A1');
	return (await currentLearner(user!.id))!;
}
async function open(learner: Learner, body: string) {
	const id = await addText(learner.courseId);
	await fillText(id, learner, { title: 'Un texto', body });
	return (await getPage(id, 1))!;
}
/** Taps a word on a new page. */
async function tap(learner: Learner, body: string, text: string) {
	return lookUp(learner, await open(learner, body), { start: body.indexOf(text), text });
}
async function save(learner: Learner, word: { term: string; meaning?: string; context?: string }) {
	const textId = word.context && (await open(learner, word.context)).textId;
	const [added] = await addWords(learner, [{ ...word, textId: textId || undefined, draft: true }]);
	startCompletion(learner.courseId);
	await jobFinished(completionJob(learner.courseId));
	expect(await listDrafts(learner.courseId, 1)).toEqual([]);
	return (await db.select().from(words).where(eq(words.id, added!.id)))[0];
}

beforeAll(async () => {
	if (process.env.PGHOST !== 'test-db' && !process.env.PGDATABASE?.startsWith('test_'))
		throw new Error('Run the tests with compose.dev.yaml');
	await migrate();
	trackUsage(({ task }) => calls.push(task));
});
beforeEach(async () => {
	await db.delete(users);
	await db.delete(answers);
	[sam, eva] = [await newLearner('Sam'), await newLearner('Eva')];
	calls = [];
});
afterAll(async () => {
	trackUsage(() => {});
	await closeDb();
});

it('knows a word with one meaning in any sentence once two answers agree', async () => {
	const gloss = { text: 'gato', base: 'el gato', meaning: 'cat', note: '' };
	expect(await tap(sam, 'El gato mira.', 'gato')).toEqual({ start: 3, ...gloss });
	// The same answer again proves nothing.
	await tap(sam, 'El gato mira.', 'gato');
	expect(calls).toHaveLength(1);
	await tap(sam, 'Hay un gato.', 'gato');
	expect(calls).toHaveLength(2);
	expect(await tap(sam, 'Veo un Gato.', 'Gato')).toEqual({ start: 7, ...gloss, text: 'Gato' });
	expect(calls).toHaveLength(2);
});

it('lets nobody find out what others have asked', async () => {
	const body = 'El gato mira.';
	const all = async (learner: Learner) => {
		for (const text of [body, 'Un gato.', 'Mi gato.']) await tap(learner, text, 'gato');
		const page = await open(learner, 'Ana mira.');
		ensureGlosses(learner, 'Un texto', page);
		await jobFinished(glossJob(page.id));
		await save(learner, { term: 'manzanas', context: 'Compro manzanas.' });
		return calls.splice(0);
	};
	// It would be there at once, and cost nothing.
	const first = await all(sam);
	expect(first).toEqual(['look-up', 'look-up', 'gloss', 'word-details']);
	expect(await all(eva)).toEqual(first);
});

it('never counts on a word again that was something else once', async () => {
	const gloss = { start: 0, text: 'carta', base: 'la carta', meaning: 'list', note: '' };
	const learn = async (word: string, answers: object[]) => {
		const page = await open(sam, 'Una carta.');
		for (const answer of answers) await learnMeaning(sam, page, word, { ...gloss, text: word, ...answer });
		return findMeaning(sam, await open(sam, `Una ${word}.`), { start: 4, text: word });
	};
	const usual = { isUsual: true as const };
	expect(await learn('una', [usual, { ...usual, meaning: 'pismo, list' }])).toBeTruthy();
	expect(await learn('dos', [usual, {}, usual, usual, usual])).toBeNull();
	expect(await learn('tres', [usual, { ...usual, meaning: 'karta' }, usual, usual])).toBeNull();
	// Only a part of an expression.
	expect(await learn('seis', [usual, { ...usual, text: 'carta seis' }, usual, usual])).toBeNull();
	// Later answers can take it back.
	expect(await learn('una', [{}])).toBeNull();
});

it('asks about a word with several meanings again, except in the same sentence', async () => {
	const sentence = 'Ana mira el mar desde la ventana de su casa todos los días.';
	const first = await tap(sam, `Hola. ${sentence}`, 'mira');
	expect(await tap(sam, sentence, 'mira')).toEqual({ ...first, start: 4 });
	expect(calls).toHaveLength(1);
	await tap(sam, 'Ana mira el mar desde la ventana de su casa todos los años.', 'mira');
	expect(calls).toHaveLength(2);
	// A short one says little, so what is around it counts.
	await tap(sam, 'Ana mira. Es una tienda.', 'mira');
	await tap(sam, 'Ana mira. Es un perro.', 'mira');
	expect(calls).toHaveLength(4);
	// The sentence is somebody's own.
	await tap(eva, sentence, 'mira');
	expect(calls).toHaveLength(5);
});

it('finds the whole expression again', async () => {
	const body = 'Al final Ana se dio cuenta de que no había nadie en casa.';
	const gloss = await tap(sam, body, 'cuenta');
	expect(gloss).toMatchObject({ start: 13, text: 'se dio cuenta' });
	expect(await tap(sam, body, 'cuenta')).toEqual(gloss);
	expect(calls).toHaveLength(1);
});

it('makes no more calls than one after another would for taps at the same moment', async () => {
	const mira = tap(sam, 'Ana mira.', 'mira');
	const bodies = ['Un gato.', 'Un gato.', 'Mi gato.', 'Su gato.', 'Tu gato.'];
	const [first, ...found] = await Promise.all(bodies.map((body) => tap(sam, body, 'gato')));
	expect(found.every((one) => one?.meaning === first?.meaning)).toBe(true);
	await mira;
	expect(calls).toHaveLength(3);
});

it('asks again when the model is another one', async () => {
	await tap(sam, 'El gato mira.', 'gato');
	await tap({ ...sam, helperModel: 'opus' }, 'El gato mira.', 'gato');
	expect(calls).toHaveLength(2);
});

it('explains a page that comes again without asking', async () => {
	const body = 'El gato mira. Ana se dio cuenta.';
	const explain = async (learner: Learner) => {
		const page = await open(learner, body);
		ensureGlosses(learner, 'Un texto', page);
		await jobFinished(glossJob(page.id));
		return (await getPage(page.textId, 1))!;
	};
	const { glosses, isExplained } = await explain(sam);
	expect(isExplained).toBe(true);
	expect(await explain(sam)).toMatchObject({ glosses, isExplained: true });
	expect(calls).toEqual(['gloss']);
	// On a page Claude says what a word means there, and nothing about other places.
	expect(await findMeaning(eva, await open(eva, 'Un gato.'), { start: 3, text: 'gato' })).toBeNull();
	// Its words may say something about Sam.
	expect((await explain(eva)).glosses).toEqual(glosses);
	expect(calls).toEqual(['gloss', 'gloss']);
});

it('has everything of an explained page at once when it comes again, and its sentences elsewhere', async () => {
	const body = 'El gato mira. Al final Ana se dio cuenta de que no había nadie.';
	const page = await open(sam, body);
	ensureGlosses(sam, 'Un texto', page);
	await jobFinished(glossJob(page.id));
	const { glosses } = (await getPage(page.textId, 1))!;
	calls = [];
	const cuenta = glosses.find(({ text }) => text.includes('cuenta'));
	expect(await tap(sam, body, 'cuenta')).toEqual(cuenta);
	const again = await open(sam, body);
	await findMeaning(sam, again, { start: 3, text: 'gato' });
	expect(await getPage(again.textId, 1)).toMatchObject({ glosses, isExplained: true });
	const other = 'Es de noche. Al final Ana se dio cuenta de que no había nadie.';
	expect(await tap(sam, other, 'cuenta')).toEqual({ ...cuenta, start: other.indexOf(cuenta!.text) });
	expect(calls).toEqual([]);
	await tap(eva, other, 'cuenta');
	expect(calls).toEqual(['look-up']);
});

it('completes a word that was deleted for nothing', async () => {
	const mine = await save(sam, { term: 'manzanas', context: 'Compro manzanas.' });
	expect(mine).toMatchObject({ term: 'la manzana', draft: false });
	await deleteWords(sam.courseId, [mine!.id]);
	const found = { term: 'la manzana', meaning: mine!.meaning, context: 'Una manzana roja.' };
	const again = await save(sam, found);
	expect(again).toMatchObject({ term: 'la manzana', example: mine!.example, topic: mine!.topic });
	await db.delete(words);
	expect(await save(sam, { term: 'manzana' })).toMatchObject({ term: 'la manzana', example: mine!.example });
	expect(calls).toEqual(['word-details']);
});

it('asks about a word with several meanings for each sentence and each person', async () => {
	await save(sam, { term: 'banco', context: 'Se sentó en un banco.' });
	await db.delete(words);
	await save(sam, { term: 'banco', context: 'Se sentó en un banco.' });
	expect(calls).toHaveLength(1);
	await db.delete(words);
	await save(sam, { term: 'banco', context: 'El banco abre a las nueve.' });
	await save(eva, { term: 'banco', context: 'El banco abre a las nueve.' });
	expect(calls).toHaveLength(3);
});

it('forgets everything that was found in a text when it is deleted', async () => {
	const body = 'El gato mira. Ana se dio cuenta de que no había nadie.';
	const page = await open(sam, body);
	const { textId } = page;
	await lookUp(sam, page, { start: 3, text: 'gato' });
	ensureGlosses(sam, 'Un texto', page);
	await jobFinished(glossJob(page.id));
	const found = { term: 'el gato', context: 'El gato mira.', textId, draft: true };
	const [added] = await addWords(sam, [found]);
	startCompletion(sam.courseId);
	await jobFinished(completionJob(sam.courseId));
	const kept = (await db.select().from(answers)).map(({ textId }) => textId);
	expect(kept.length).toBeGreaterThan(5);
	expect(new Set(kept)).toEqual(new Set([textId]));
	await deleteText(sam.courseId, textId);
	expect(await db.$count(answers)).toBe(0);
	// What they have saved is theirs. It does not bring the sentence back.
	await db.update(words).set({ draft: true, context: found.context }).where(eq(words.id, added!.id!));
	startCompletion(sam.courseId);
	await jobFinished(completionJob(sam.courseId));
	expect((await db.select().from(words))[0]).toMatchObject({ draft: false, term: 'el gato' });
	expect(await db.$count(answers)).toBe(0);
});

it('does not take an entry with another meaning than the one somebody has found', async () => {
	await save(sam, { term: 'la manzana' });
	await db.delete(words);
	await save(sam, { term: 'la manzana', meaning: 'blok domów' });
	expect(calls).toHaveLength(2);
});

it('does not take a word in a sentence for the one on a flashcard', async () => {
	await save(sam, { term: 'la manzana' });
	await tap(sam, 'Una manzana.', 'manzana');
	expect(calls).toEqual(['word-details', 'look-up']);
	await db.delete(words);
	await save(sam, { term: 'la manzana', context: 'Dieron la vuelta a la manzana.' });
	expect(calls).toHaveLength(3);
});
