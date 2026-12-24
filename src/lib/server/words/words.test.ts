// The vocabulary with a real database and a stand-in for Claude Code.
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { trackUsage } from '../claude.ts';
import { closeDb, db, migrate } from '../db.ts';
import { clockIn } from '../day.ts';
import { jobFinished, lastFailure } from '../jobs.ts';
import { claudeLimit } from '../limits.ts';
import { currentLearner, describeLearner, type Learner } from '../learner.ts';
import { addText } from '../reading/store.ts';
import { cards, courses, reviews, users, words } from '../schema.ts';
import {
	createUser,
	setLearningLanguage,
	setLevel,
	setModels,
	setNativeLanguage
} from '../users.ts';
import { DIRECTIONS, type Rating } from '../../words.ts';
import { answerCard, comingDays, getLimits, getQueue, placeAt, undo } from './reviews.ts';
import {
	addWords,
	completeWord,
	deleteWords,
	editWord,
	findSaved,
	findWord,
	listDrafts,
	listKnown,
	listRelatives,
	listWords,
	learn,
	makeCards,
	mergeWords,
	resetCards,
	setKnown,
	setSuspended,
	type NewWord
} from './store.ts';
import {
	acceptProposal,
	completionJob,
	ensureCompletion,
	ensureTopics,
	getProposal,
	proposalJob,
	saveFound,
	startCompletion,
	startProposal,
	topicsJob
} from './writer.ts';

let sam: Learner;

async function newLearner(username: string): Promise<Learner> {
	const user = await createUser(username, 'good-password');
	if (!user) throw new Error('username taken');
	await setLearningLanguage(user.id, 'es');
	await setNativeLanguage(user.id, 'pl');
	await setLevel(user.id, 'es', 'A1');
	const learner = await currentLearner(user.id);
	if (!learner) throw new Error('settings are not filled in');
	return learner;
}

const add = async (...drafts: (string | NewWord)[]) =>
	(await addWords(sam, drafts.map((one) => (typeof one === 'string' ? { term: one, meaning: `this is ${one}` } : one)))).map(
		(word) => word?.id ?? ''
	);
const terms = async (learner = sam) =>
	(await listWords(learner.courseId)).map(({ term }) => term).sort();
const read = async (id: string) => {
	const found = await findWord(sam.courseId, id);
	if (!found) throw new Error('no such word');
	return found;
};

beforeAll(migrate);
beforeEach(async () => {
	await db.delete(users);
	sam = await newLearner('Sam');
});
afterAll(closeDb);

describe('adding words', () => {
	it('adds a word once, however it is written', async () => {
		const saved = await addWords(sam, [
			{ term: 'la casa', meaning: 'dom' },
			{ term: 'Casa.' },
			{ term: '…' },
			{ term: 'el capital' },
			{ term: 'la capital' }
		]);
		expect(saved.map((word) => word?.isNew)).toEqual([true, false, undefined, true, true]);
		expect(saved[1]?.id).toBe(saved[0]?.id);
		expect((await addWords(sam, [{ term: 'una casa' }]))[0]).toEqual({
			id: saved[0]?.id,
			isNew: false
		});
		expect(await terms()).toEqual(['el capital', 'la capital', 'la casa']);
	});

	it('knows a Polish verb by either half of its pair', async () => {
		await setNativeLanguage(sam.userId, 'en');
		await setLearningLanguage(sam.userId, 'pl');
		await setLevel(sam.userId, 'pl', 'A1');
		const course = (await currentLearner(sam.userId)) as Learner;
		const [pair] = await addWords(course, [{ term: 'robić / zrobić', meaning: 'to do' }]);
		const again = await addWords(course, [{ term: 'zrobić' }, { term: 'Robić' }, { term: 'zrobić / robić' }]);
		expect(again.map((word) => word?.id)).toEqual([pair?.id, pair?.id, pair?.id]);
		expect(await findSaved(course, ['zrobić', 'robić', 'zarobić'])).toEqual(
			new Map([['zrobić', pair?.id], ['robić', pair?.id]])
		);
		// The other way round, and with both in one go.
		const [alone, both] = await addWords(course, [{ term: 'kupić' }, { term: 'kupować / kupić' }]);
		expect(both).toEqual({ id: alone?.id, isNew: false });
		// Another verb with the same end is another word.
		expect((await addWords(course, [{ term: 'iść / pójść' }, { term: 'chodzić' }])).map((word) => word?.isNew)).toEqual([true, true]);
	});

	it('stays correct when the same words are added at the same time', async () => {
		const drafts = ['la mesa', 'la silla', 'el vaso'].map((term) => ({ term }));
		const all = await Promise.all([1, 2, 3, 4].map(() => addWords(sam, drafts)));
		expect(await terms()).toHaveLength(3);
		expect(new Set(all.flat().map((word) => word?.id)).size).toBe(3);
	});

	it('keeps the words of others apart', async () => {
		const [id = ''] = await add('la casa');
		const eve = await newLearner('Eve');
		expect(await findWord(eve.courseId, id)).toBeNull();
		await deleteWords(eve.courseId, [id]);
		await makeCards(eve.courseId, [id], DIRECTIONS);
		await setKnown(eve.courseId, [id], true);
		expect(await editWord(eve, id, { ...(await read(id)).word, term: 'mine' })).toBeNull();
		expect(await read(id)).toMatchObject({ word: { term: 'la casa', known: false }, cards: [] });
		expect(await findWord(sam.courseId, 'not-an-id')).toBeNull();
	});

	it('links related words and ones that look alike', async () => {
		const [cheap = '', , man = ''] = await add(
			{ term: 'barato', related: [{ term: 'caro', how: 'opposite' }] },
			'caro',
			'el hombre'
		);
		const [shoulder = ''] = await add('el hombro');
		expect((await read(cheap)).links).toMatchObject([{ term: 'caro', how: 'opposite' }]);
		expect((await read(man)).links).toMatchObject([{ id: shoulder, how: 'confusable' }]);
		expect((await read(shoulder)).links).toMatchObject([{ id: man, term: 'el hombre' }]);
	});

	it('does not turn a word into one that is already there', async () => {
		const [house = '', table = ''] = await add('la casa', 'la mesa');
		const text = { ...(await read(table)).word, term: 'Casa' };
		expect(await editWord(sam, table, text)).toBe(house);
		expect(await editWord(sam, table, { ...text, term: 'las mesas' })).toBeNull();
		expect(await terms()).toEqual(['la casa', 'las mesas']);
	});

	it('merges two words with their cards and links', async () => {
		const [house = '', home = '', street = ''] = await add(
			{ term: 'la casa', meaning: 'dom' },
			{ term: 'el hogar', note: 'a note', related: [{ term: 'la calle', how: 'family' }] },
			'la calle'
		);
		await makeCards(sam.courseId, [home], ['recognise']);
		await answer((await read(home)).cards[0]!.id, 3);
		await makeCards(sam.courseId, [house], DIRECTIONS);
		await mergeWords(sam.courseId, house, home);
		const merged = await read(house);
		expect(await terms()).toEqual(['la calle', 'la casa']);
		expect(merged.word).toMatchObject({ meaning: 'dom', note: 'a note' });
		expect(merged.cards.map(({ direction, reps }) => [direction, reps])).toEqual([
			['recognise', 1],
			['produce', 0]
		]);
		expect(merged.links).toMatchObject([{ id: street }]);
	});
});

const DAY = 24 * 60 * 60_000;
const start = new Date('2026-05-05T10:00:00Z');
const at = (days: number, minutes = 0) =>
	clockIn('Europe/Warsaw', new Date(start.getTime() + days * DAY + minutes * 60_000));

async function answer(id: string, rating: Rating, clock = at(0)) {
	const [card] = await db.select().from(cards).where(eq(cards.id, id));
	return answerCard(sam.courseId, { card: id, reps: card?.reps ?? 0, rating, took: 900 }, 90, clock);
}

describe('reviewing', () => {
	const queue = async (clock = at(0), options = {}) =>
		getQueue(sam.courseId, await getLimits(sam.userId), clock, options);

	it('stops after enough cards, but leaves none half learned', async () => {
		const ids = await add(...Array.from({ length: 9 }, (_, index) => `palabra ${index}`));
		await makeCards(sam.courseId, ids, ['recognise']);
		const until = 2;
		const [one] = [(await queue(at(0), { until })).card!.id];
		await answer(one, 3);
		const other = (await queue(at(0, 1), { until })).card!.id;
		await answer(other, 3, at(0, 1));
		// Only the second step of both is left, early, as when nothing else is.
		expect(await queue(at(0, 2), { until })).toMatchObject({
			...{ card: { id: one }, done: 2, isEnough: false },
			place: 'Again'
		});
		await answer(one, 3, at(0, 2));
		expect((await queue(at(0, 3), { until })).card?.id).toBe(other);
		await answer(other, 3, at(0, 3));
		const over = await queue(at(0, 4), { until });
		expect(over).toMatchObject({ card: null, isEnough: true, left: { new: 7 }, done: 2 });
		// What is taken back is asked again.
		expect((await queue(at(0, 4), { until, first: other })).card).toBeNull();
		expect(await undo(sam.courseId, at(0, 4))).toBe(other);
		expect((await queue(at(0, 4), { until, first: other })).card?.id).toBe(other);
		await answer(other, 3, at(0, 4));
		// And on with the next ones, to the end if few are left.
		expect((await queue(at(0, 5), { until: 4 })).card?.state).toBe('new');
		await setKnown(sam.courseId, ids.slice(4), true);
		expect((await queue(at(0, 5), { until })).card?.state).toBe('new');
	});

	it('says where they are, and never goes back', async () => {
		await makeCards(sam.courseId, await add('uno', 'dos', 'tres'), ['recognise']);
		const places: string[] = [];
		for (let minute = 0; minute < 12; minute++) {
			const { card, place } = await queue(at(0, minute), { until: 20 });
			if (!card) break;
			places.push(place);
			await answer(card.id, 3, at(0, minute));
		}
		expect(places.filter((place) => place !== 'Again')).toEqual(['1 of 3', '2 of 3', '3 of 3']);
		expect(places).toHaveLength(6);
		// It is the sitting that counts, and a few more than that are done at once.
		expect(placeAt(0, 191, 20)).toBe('1 of 20');
		expect(placeAt(19, 172, 20)).toBe('20 of 20');
		expect(placeAt(20, 171, 40)).toBe('1 of 20');
		expect([placeAt(0, 25, 20), placeAt(20, 5, 20)]).toEqual(['1 of 25', '21 of 25']);
		expect(placeAt(0, 26, 20)).toBe('1 of 20');
	});

	it('goes through a word like Anki', async () => {
		const ids = await add('la casa');
		await makeCards(sam.courseId, ids, DIRECTIONS);
		const first = await queue();
		expect(first).toMatchObject({
			card: { direction: 'recognise', state: 'new' },
			word: { term: 'la casa' },
			left: { new: 1, learning: 0, review: 0 }
		});
		const { id } = first.card!;
		await answer(id, 3);
		// The next step is in ten minutes, but there is nothing else to do.
		expect(await queue(at(0, 1))).toMatchObject({ card: { id }, left: { new: 0, learning: 1 } });
		await answer(id, 3, at(0, 10));
		// The other direction would be too easy today.
		expect(await queue(at(0, 11))).toMatchObject({ card: null, left: { new: 0 }, nextAt: null });
		expect(await queue(at(1))).toMatchObject({ card: { direction: 'produce' } });

		const [card] = await db.select().from(cards).where(eq(cards.id, id));
		expect(card).toMatchObject({ state: 'review', reps: 2, lapses: 0 });
		expect((await comingDays(sam.courseId, at(0, 11))).reduce((a, b) => a + b)).toBe(1);
		const due = card!.interval;
		expect(await queue(at(due))).toMatchObject({ card: { id }, left: { review: 1 } });
	});

	it('counts an answer once', async () => {
		await makeCards(sam.courseId, await add('la casa'), ['recognise']);
		const { card } = await queue();
		const one = { card: card!.id, reps: 0, rating: 3 as const, took: 5 };
		const both = await Promise.all([
			answerCard(sam.courseId, one, 90, at(0)),
			answerCard(sam.courseId, one, 90, at(0, 1))
		]);
		expect(both.sort()).toEqual([false, true]);
		expect(await db.select().from(reviews)).toHaveLength(1);

		const eve = await newLearner('Eve');
		expect(await answerCard(eve.courseId, { ...one, reps: 1 }, 90, at(0))).toBe(false);
	});

	it('takes an answer back', async () => {
		await makeCards(sam.courseId, await add('la casa', 'la mesa'), ['recognise']);
		const { card: before } = await queue();
		await answer(before!.id, 1);
		expect(await undo(sam.courseId, at(0, 1))).toBe(before!.id);
		const { card: after } = await queue(at(0, 1), { first: before!.id });
		expect(after).toEqual(before);
		expect(await db.select().from(reviews)).toHaveLength(0);
		expect(await undo(sam.courseId, at(0, 1))).toBeNull();

		// Not an answer of yesterday, and not one of a card that was started over since.
		await answer(before!.id, 3);
		expect(await undo(sam.courseId, at(1))).toBeNull();
		await resetCards(sam.courseId, [before!.wordId]);
		expect(await undo(sam.courseId, at(0, 1))).toBeNull();
	});

	it('keeps to the limits of the day', async () => {
		await db.update(users).set({ newPerDay: 2 }).where(eq(users.id, sam.userId));
		const ids = await add('uno', 'dos', 'tres', 'cuatro', 'cinco');
		await makeCards(sam.courseId, ids, ['produce']);
		expect(await queue()).toMatchObject({ left: { new: 2 }, moreNew: 3 });
		for (const _ of [1, 2]) await answer((await queue()).card!.id, 4);
		expect(await queue()).toMatchObject({ card: null, left: { new: 0 }, moreNew: 3 });
		expect(await queue(at(0), { extra: 1 })).toMatchObject({ card: { state: 'new' }, moreNew: 2 });
		expect(await queue(at(1))).toMatchObject({ left: { new: 2 } });
	});

	it('counts new cards as reviews, like Anki', async () => {
		const limit = (reviewsPerDay: number) =>
			db.update(users).set({ reviewsPerDay }).where(eq(users.id, sam.userId));
		await makeCards(sam.courseId, await add('uno', 'dos', 'tres', 'cuatro'), ['produce']);
		for (const _ of [1, 2]) await answer((await queue()).card!.id, 4);
		const later = at(60);
		expect(await queue(later)).toMatchObject({ left: { new: 2, review: 2 } });
		await limit(3);
		expect(await queue(later)).toMatchObject({ left: { new: 1, review: 2 } });
		await limit(1);
		expect(await queue(later)).toMatchObject({ left: { new: 0, review: 1 } });
		await answer((await queue(later)).card!.id, 3, later);
		expect(await queue(later)).toMatchObject({ card: null, left: { new: 0, review: 0 } });
	});

	it('does not lose an answer that comes together with taking back the last', async () => {
		await makeCards(sam.courseId, await add('la casa'), ['recognise']);
		const { card } = await queue();
		await answer(card!.id, 1);
		await Promise.all([undo(sam.courseId, at(0, 2)), answer(card!.id, 1, at(0, 1))]);
		const [after] = await db.select().from(cards).where(eq(cards.id, card!.id));
		expect(await db.select().from(reviews)).toHaveLength(after!.reps);
	});

	it('does not ask what has no meaning yet', async () => {
		await makeCards(sam.courseId, await add({ term: 'uno' }), ['recognise']);
		expect(await queue()).toMatchObject({ card: null, left: { new: 0 } });
	});

	it('leaves out what is known or paused', async () => {
		const [a = '', b = ''] = await add('uno', 'dos');
		await makeCards(sam.courseId, [a, b], ['recognise']);
		await setKnown(sam.courseId, [a], true);
		await setSuspended(sam.courseId, [b], true);
		expect(await queue()).toMatchObject({ card: null, left: { new: 0 } });
		// Asking for flashcards says that it is not known after all.
		await makeCards(sam.courseId, [a], ['recognise']);
		expect(await queue()).toMatchObject({ word: { term: 'uno' } });
	});

	it('tells the teacher what is being learned', async () => {
		const ids = await add({ term: 'la casa', meaning: 'dom' }, { term: 'el año', meaning: 'rok' });
		await makeCards(sam.courseId, ids, ['recognise']);
		await answer((await queue()).card!.id, 1);
		const about = await describeLearner(sam);
		expect(about).toContain('- la casa: dom');
		expect(about).not.toContain('rok');
	});
});

it('links look-alikes among thousands of words, a few for each', async () => {
	const letters = 'abcdefghijklmnopqrstuvwxyz';
	const drafts = Array.from({ length: 26 ** 2 * 5 }, (_, index) => ({
		term: `hombre${letters[index % 26]}${letters[Math.floor(index / 26) % 26]}${'x'.repeat(Math.floor(index / 676))}`,
		meaning: 'x'
	}));
	const start = performance.now();
	const added = await addWords(sam, drafts);
	// Seconds, not minutes, also on a busy computer.
	expect(performance.now() - start).toBeLessThan(20_000);
	const { links } = (await findWord(sam.courseId, added[0]!.id))!;
	expect(links.length).toBeGreaterThan(0);
	expect(links.length).toBeLessThanOrEqual(6);
}, 20_000);

it('does not link a word with ever more others', async () => {
	const [first = ''] = await add('libro');
	for (const letter of 'abcdefgh') await add(`libro${letter}`);
	expect((await read(first)).links).toHaveLength(6);
});

describe('words from Claude', () => {
	const queue = async (limits = {}) =>
		getQueue(sam.courseId, { ...(await getLimits(sam.userId)), ...limits }, at(0));
	const propose = async (topic: string, count: number) => {
		startProposal(sam.courseId, topic, count);
		await jobFinished(proposalJob(sam.courseId));
		expect(lastFailure(proposalJob(sam.courseId))).toBeNull();
		return (await getProposal(sam.courseId)).proposal;
	};

	const accept = async (...choices: ('learn' | 'know' | 'skip')[]) => {
		const { proposal } = await getProposal(sam.courseId);
		return acceptProposal(sam, proposal?.id ?? '', choices, DIRECTIONS);
	};
	const complete = async () => {
		startCompletion(sam.courseId);
		await jobFinished(completionJob(sam.courseId));
		return lastFailure(completionJob(sam.courseId));
	};

	it('writes as many as asked for, and none that is there already', async () => {
		await add('la palabra1', 'palabra3');
		const proposal = await propose('zakupy', 8);
		expect(proposal?.topic).toBe('zakupy');
		const written = proposal?.words.map(({ term }) => term) ?? [];
		expect(written).toHaveLength(8);
		expect(written).not.toContain('la palabra1');
		expect(written).not.toContain('la palabra3');
		expect(new Set(written).size).toBe(8);
	});

	it('saves what the learner decides', async () => {
		await propose('zakupy', 3);
		expect(await accept('learn', 'know', 'skip')).toBe(1);
		const list = await listWords(sam.courseId);
		expect(list.map(({ level }) => level).sort()).toEqual(['known', 'saved']);
		expect((await getProposal(sam.courseId)).proposal).toBeNull();
		expect(await accept('learn')).toBeNull();
		// Known words are not proposed again.
		const next = await propose('zakupy', 3);
		for (const { term } of list) expect(next?.words.map((word) => word.term)).not.toContain(term);
	});

	it('shows the words that are close to what they ask for, and then the latest', async () => {
		await add(
			{ term: 'el tomate', meaning: 'pomidor', topic: 'Warzywa' },
			{ term: 'pagar', meaning: 'płacić', topic: 'Zakupy' },
			{ term: 'la verdulería', meaning: 'warzywniak', topic: 'Zakupy' },
			{ term: 'el perro', meaning: 'pies', topic: 'Zwierzęta' },
			{ term: 'el gato', meaning: 'kot', topic: 'Zwierzęta' }
		);
		const known = (limit: number) => listKnown(sam.courseId, 'W warzywniaku', limit);
		expect(await known(9)).toEqual({
			terms: ['el tomate', 'la verdulería', 'pagar', 'el gato', 'el perro'],
			isAll: true
		});
		expect(await known(4)).toMatchObject({ terms: { length: 4 }, isAll: false });
	});

	it('takes choices only for the words they were made for', async () => {
		const first = await propose('zakupy', 2);
		await propose('dom', 3);
		expect(await acceptProposal(sam, first!.id, ['learn'], DIRECTIONS)).toBeNull();
		expect((await getProposal(sam.courseId)).proposal?.words).toHaveLength(3);
		expect(await terms()).toEqual([]);
	});

	it('makes flashcards of a word that had none', async () => {
		await propose('zakupy', 1);
		await add('la palabra1');
		expect(await accept('learn')).toBe(1);
		expect(await listWords(sam.courseId)).toMatchObject([{ term: 'la palabra1', level: 'saved' }]);
	});

	it('does not propose other forms of words that are there', async () => {
		await db.update(words).set({ forms: ['palabra2'] });
		await add('la cosa');
		await db.update(words).set({ forms: ['f:palabra2'] });
		expect((await propose('zakupy', 2))?.words.map(({ term }) => term)).not.toContain('la palabra2');
	});

	it('takes an answer without words for a failure', async () => {
		startProposal(sam.courseId, '[prose]', 2);
		await jobFinished(proposalJob(sam.courseId));
		expect(lastFailure(proposalJob(sam.courseId))).toBeTruthy();
		expect((await getProposal(sam.courseId)).proposal).toBeNull();

		await add({ term: 'prosa', draft: true }, { term: 'uno', draft: true });
		expect(await complete()).toBeTruthy();
		expect(await listDrafts(sam.courseId, 9)).toHaveLength(2);
	});

	it('asks again for what an answer that broke off left out', async () => {
		await add({ term: 'mitad', draft: true }, { term: 'manzanas', draft: true });
		expect(await complete()).toBeNull();
		expect(await terms()).toEqual(['la mitad', 'la manzana'].sort());
		expect(await listDrafts(sam.courseId, 9)).toEqual([]);
	});

	it('does not ask for ever about something that is not a word', async () => {
		await add({ term: 'signos', draft: true }, { term: 'xyzzy', draft: true });
		expect(await complete()).toBeNull();
		expect(await terms()).toEqual(['signos', 'xyzzy']);
		expect(await listDrafts(sam.courseId, 9)).toEqual([]);
	});

	it('leaves alone what the learner has written', async () => {
		const [both = '', edited = ''] = await add(
			{ term: 'manzanas', meaning: 'moje jabłka', draft: true },
			{ term: 'casas', draft: true }
		);
		const text = { term: 'la casita', meaning: 'domek', topic: '', example: '', exampleMeaning: '' };
		await editWord(sam, edited, { ...text, note: '', kind: 'noun' });
		const written = { ...text, term: 'la casa', kind: 'noun' as const, note: '', related: [] };
		expect(await completeWord(sam, edited, written)).toBeNull();
		await complete();
		expect((await read(edited)).word).toMatchObject({ term: 'la casita', meaning: 'domek' });
		expect((await read(both)).word).toMatchObject({
			term: 'manzanas',
			meaning: 'moje jabłka',
			example: 'Aquí está la manzana.'
		});
	});

	it('gives up when there are no new words', async () => {
		expect((await propose('[nothing new]', 5))?.words).toEqual([]);
	});

	it('completes saved words and joins duplicates', async () => {
		const [house = ''] = await add({ term: 'la casa', meaning: 'dom' });
		await add(
			{ term: 'manzanas', draft: true, context: 'Compro manzanas.' },
			{ term: 'casas', draft: true },
			{ term: 'xyzzy', draft: true }
		);
		startCompletion(sam.courseId);
		await jobFinished(completionJob(sam.courseId));
		expect(await terms()).toEqual(['la casa', 'la manzana', 'xyzzy']);
		expect(await listDrafts(sam.courseId, 9)).toEqual([]);
		expect((await read(house)).word.meaning).toBe('dom');
		const [apple] = await db.select().from(words).where(eq(words.term, 'la manzana'));
		expect(apple).toMatchObject({ meaning: 'meaning of la manzana', context: '', draft: false });
	});

	it('remembers a form of a word that was itself still a draft', async () => {
		await add({ term: 'manzanas', draft: true }, { term: 'la manzana', draft: true });
		startCompletion(sam.courseId);
		await jobFinished(completionJob(sam.courseId));
		expect(await terms()).toEqual(['la manzana']);
		await add({ term: 'manzanas', draft: true });
		expect(await listDrafts(sam.courseId, 9)).toEqual([]);
	});

	it('brings back what was saved, and asks about it once, when they begin to review', async () => {
		const asked = vi.fn();
		trackUsage(asked);
		try {
			expect(await saveFound(sam, [{ term: 'manzanas' }])).toBe(1);
			expect(await saveFound(sam, [{ term: 'manzanas' }, { term: 'casas' }])).toBe(1);
			expect(asked).not.toHaveBeenCalled();
			// They count, but there is nothing to show yet.
			expect(await queue()).toMatchObject({ card: null, left: { new: 2 }, unwritten: 2 });

			await ensureCompletion(sam);
			await jobFinished(completionJob(sam.courseId));
			expect(asked).toHaveBeenCalledOnce();
			expect(await terms()).toEqual(['la casa', 'la manzana']);
			const { word, left, unwritten } = await queue();
			expect(word?.meaning).toBeTruthy();
			expect([left.new, unwritten]).toEqual([2, 0]);
		} finally {
			trackUsage(() => {});
		}
	});

	it('asks what is ready while the rest has no meaning yet', async () => {
		await saveFound(sam, [{ term: 'manzanas' }, { term: 'la casa', meaning: 'dom' }]);
		expect(await queue()).toMatchObject({ word: { term: 'la casa' }, left: { new: 2 }, unwritten: 1 });
	});

	it('keeps to the limit of the day, and leaves out what they know', async () => {
		await saveFound(sam, ['uno', 'dos', 'tres'].map((term) => ({ term, meaning: term })));
		const [one] = await listWords(sam.courseId);
		await setKnown(sam.courseId, [one!.id], true);
		expect(await queue({ newPerDay: 1 })).toMatchObject({ left: { new: 1 }, moreNew: 1 });
		await learn(sam.courseId, [one!.id], DIRECTIONS);
		expect(await queue()).toMatchObject({ left: { new: 3 } });
	});

	it('gives words cards when they are to be learned after all', async () => {
		const [id = ''] = await add({ term: 'el sol', known: true });
		expect((await read(id)).cards).toEqual([]);
		await learn(sam.courseId, [id], ['produce']);
		await learn(sam.courseId, [id], DIRECTIONS);
		expect((await read(id)).cards.map(({ direction }) => direction)).toEqual(['produce']);
	});

	it('shows Claude only the words that may be related', async () => {
		const text = { textId: await addText(sam.courseId) };
		await add(
			{ term: 'el hombro', meaning: 'ramię', topic: 'Ciało' },
			{ term: 'la comida', meaning: 'jedzenie', topic: 'Kuchnia' },
			{ term: 'devorar', meaning: 'pożerać, jeść', topic: 'Kuchnia' },
			{ term: 'el tren', meaning: 'pociąg', topic: 'Podróże', ...text },
			{ term: 'la estación', meaning: 'dworzec', topic: 'Podróże' },
			{ term: 'el gato', meaning: 'kot', topic: 'Zwierzęta' }
		);
		const drafts = await add(
			{ term: 'el hombre', draft: true },
			{ term: 'comer', meaning: 'jeść', draft: true },
			{ term: 'el billete', draft: true, ...text }
		);
		const all = await listRelatives(sam, drafts, 20);
		expect(all.slice(0, 3)).toEqual(['el hombro', 'la comida', 'devorar']);
		expect(all.slice(3).sort()).toEqual(['el tren', 'la estación']);
		expect(await listRelatives(sam, drafts, 1)).toEqual(['el hombro']);
	});

	it('goes on with saved words after a failure only when asked', async () => {
		await setModels(sam.userId, 'opus', 'no-words');
		await add({ term: 'casas', draft: true });
		await ensureCompletion(sam);
		await jobFinished(completionJob(sam.courseId));
		expect(lastFailure(completionJob(sam.courseId))).toMatch(/did not answer/);
		await setModels(sam.userId, 'opus', 'sonnet');
		await ensureCompletion(sam);
		expect(await listDrafts(sam.courseId, 9)).toHaveLength(1);
		startCompletion(sam.courseId);
		await jobFinished(completionJob(sam.courseId));
		expect(await terms()).toEqual(['la casa']);
	});

	it('counts every question to Claude', async () => {
		while (claudeLimit.hit(sam.userId));
		await add(...Array.from({ length: 25 }, (_, index) => ({ term: `nada${index}`, draft: true })));
		startCompletion(sam.courseId);
		await jobFinished(completionJob(sam.courseId));
		expect(await listDrafts(sam.courseId, 99)).toHaveLength(5);
	});

	it('has ideas for topics', async () => {
		await ensureTopics(sam);
		await jobFinished(topicsJob(sam.courseId));
		expect((await getProposal(sam.courseId)).topics).toEqual(['At the market', 'Climbing']);
		await propose('Climbing', 1);
		await accept('learn');
		expect((await getProposal(sam.courseId)).topics).toEqual(['At the market']);
		await db.delete(courses).where(eq(courses.id, sam.courseId));
	});
});
