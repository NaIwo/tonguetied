// Vocabulary to Anki and back, with a real database and real packages.
import { eq, inArray } from 'drizzle-orm';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { readPackage } from '../anki/read.ts';
import { closeDb, db, migrate } from '../db.ts';
import { clockIn } from '../day.ts';
import { currentLearner, type Learner } from '../learner.ts';
import { cards, reviews, users, words } from '../schema.ts';
import { createUser, setLearningLanguage, setLevel, setNativeLanguage } from '../users.ts';
import { DIRECTIONS, type Rating } from '../../words.ts';
import { ankiCss, countExports, exportWords, type ExportOptions } from './export.ts';
import {
	describeImport,
	guessDirections,
	guessFields,
	importWords,
	saveImport,
	type Mapping
} from './import.ts';
import { answerCard } from './reviews.ts';
import { memoryOf } from './schedule.ts';
import { addWords, learn, listDecks, listWords, makeCards, mergeWords, setKnown, setTopic } from './store.ts';

let sam: Learner;
const NAMES = { learning: ['Spanish', 'español'], native: ['Polish', 'polski'] };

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

beforeAll(migrate);
beforeEach(async () => {
	await db.delete(users);
	sam = await newLearner('Sam');
});
afterAll(closeDb);

const DAY = 24 * 60 * 60_000;
const start = Date.UTC(2026, 4, 6, 10);
const at = (days: number) => clockIn('Europe/Warsaw', new Date(start + days * DAY));

const OPTIONS: ExportOptions = {
	which: 'changed',
	deck: 'Spanish::Home',
	progress: true,
	design: 'moss',
	retention: 90
};

async function addHouse(learner = sam) {
	const [house] = await addWords(learner, [
		{
			term: 'la casa',
			meaning: 'dom & <co>',
			topic: 'My home',
			example: 'Mi casa es {{tu}} casa.',
			note: 'a "note" [sound:a.mp3]'
		}
	]);
	await makeCards(learner.courseId, [house!.id], DIRECTIONS);
	return house!.id;
}

async function answer(learner: Learner, wordId: string, rating: Rating, day: number) {
	const all = await db.select().from(cards).where(eq(cards.wordId, wordId)).orderBy(cards.direction);
	const [card] = all;
	expect(
		await answerCard(learner.courseId, { card: card!.id, reps: card!.reps, rating, took: 9 }, 90, at(day))
	).toBe(true);
}

/** Imports with the fields and decks the app proposes. */
async function bring(learner: Learner, file: Uint8Array, progress = true, day = 40) {
	await saveImport(learner.courseId, 'deck.apkg', file);
	const waiting = await describeImport(learner.courseId, NAMES);
	const mappings = Object.fromEntries(waiting!.noteTypes.map(({ id, mapping }) => [id, mapping]));
	return importWords(learner, { mappings, decks: [], progress }, at(day));
}

it('exports a word with its progress, and only once', async () => {
	const id = await addHouse();
	await addWords(sam, [{ term: 'el perro', meaning: 'pies' }]);
	await answer(sam, id, 4, 0);
	expect(await countExports(sam.courseId)).toEqual({ all: 1, mine: 1, changed: 1 });

	const exported = await exportWords(sam, OPTIONS, clockIn('Europe/Warsaw'));
	const { noteTypes, notes } = readPackage(exported!.file);
	expect(noteTypes).toMatchObject([{ name: 'Tonguetied' }]);
	expect(notes).toHaveLength(1);
	const [note] = notes;
	expect(note).toMatchObject({ guid: `tonguetied:${id}` });
	expect(note!.fields.slice(0, 5)).toEqual([
		'la casa',
		'dom & <co>',
		'Mi casa es {{tu}} casa.',
		'',
		'a "note" [sound:a.mp3]'
	]);
	const [asked] = await db.select().from(cards).where(eq(cards.wordId, id)).orderBy(cards.direction);
	expect(note!.cards).toMatchObject([
		{ ord: 0, deck: 'Spanish::Home', state: 'review', reps: 1, interval: asked!.interval },
		{ ord: 1, state: 'new', reps: 0, reviews: [] }
	]);
	expect(note!.cards[0]!.reviews).toMatchObject([{ rating: 4, state: 'new' }]);

	expect(await countExports(sam.courseId)).toEqual({ all: 1, mine: 1, changed: 0 });
	expect(await exportWords(sam, OPTIONS, clockIn('Europe/Warsaw'))).toBeNull();
	expect(await listDecks(sam.courseId)).toMatchObject([{ name: 'Spanish::Home', words: 1 }]);
	// It stays where it is, whatever deck the next export goes to.
	const again = await exportWords(sam, { ...OPTIONS, which: 'all', deck: 'Other' }, at(40));
	expect(readPackage(again!.file).notes[0]!.cards[0]!.deck).toBe('Spanish::Home');
});

it('exports without progress when asked to', async () => {
	const id = await addHouse();
	await answer(sam, id, 4, 0);
	const exported = await exportWords(sam, { ...OPTIONS, progress: false }, at(40));
	const [note] = readPackage(exported!.file).notes;
	expect(note!.cards).toMatchObject([{ state: 'new', reviews: [] }, { state: 'new' }]);
});

it('brings a word back with what was learned elsewhere', async () => {
	const id = await addHouse();
	await answer(sam, id, 4, 0);
	const { file } = (await exportWords(sam, OPTIONS, at(1)))!;

	// Somebody else gets the same word and the same progress.
	const eve = await newLearner('Eve');
	expect(await bring(eve, file)).toEqual({ added: 1, merged: 0, skipped: 0 });
	const [word] = await listWords(eve.courseId);
	const [source] = await listWords(sam.courseId);
	expect(word).toMatchObject({ term: 'la casa', meaning: 'dom & <co>', level: source!.level });
	const [mine] = await db.select().from(cards).where(eq(cards.wordId, id)).orderBy(cards.direction);
	const [theirs] = await db
		.select()
		.from(cards)
		.where(eq(cards.wordId, word!.id))
		.orderBy(cards.direction);
	expect(theirs).toMatchObject({ state: 'review', interval: mine!.interval, reps: 1 });
	expect(theirs!.stability).toBeCloseTo(mine!.stability!, 3);
	expect(theirs!.due.getTime()).toBeGreaterThanOrEqual(at(mine!.interval).startOfDay().getTime());

	// Back where it is from, it is the same word, even under another name. The later answer wins.
	await db.update(words).set({ term: 'la casita', key: 'casita' }).where(eq(words.id, id));
	await answer(sam, id, 1, 9);
	expect(await bring(sam, file)).toEqual({ added: 0, merged: 1, skipped: 0 });
	expect(await listWords(sam.courseId)).toHaveLength(1);
	const [kept] = await db.select().from(cards).where(eq(cards.wordId, id)).orderBy(cards.direction);
	expect(kept).toMatchObject({ state: 'relearning', reps: 2 });
	expect(await db.select().from(reviews).where(eq(reviews.cardId, kept!.id))).toHaveLength(2);
});

it('takes the state of the later answer', async () => {
	const id = await addHouse();
	await answer(sam, id, 4, 0);
	const eve = await newLearner('Eve');
	await bring(eve, (await exportWords(sam, OPTIONS, at(1)))!.file);
	const [theirs] = await listWords(eve.courseId);
	await answer(eve, theirs!.id, 3, 20);
	const { file } = (await exportWords(eve, { ...OPTIONS, which: 'all' }, at(21)))!;
	expect(await bring(sam, file)).toMatchObject({ added: 0, merged: 1 });
	const [card] = await db.select().from(cards).where(eq(cards.wordId, id)).orderBy(cards.direction);
	expect(card).toMatchObject({ reps: 2, state: 'review' });
	expect(await db.select().from(reviews).where(eq(reviews.cardId, card!.id))).toHaveLength(2);
});

it('finds the word of a note again, whatever has become of it', async () => {
	const file = readFileSync(new URL('../anki/fixtures/new.apkg', import.meta.url));
	const mapping = { term: 0, meaning: 1, example: -1, exampleMeaning: -1, note: -1 };
	const again = async (progress = true) => {
		await saveImport(sam.courseId, 'new.apkg', file);
		const { noteTypes } = (await describeImport(sam.courseId, NAMES))!;
		const mappings = Object.fromEntries(
			noteTypes.filter(({ cloze }) => !cloze).map(({ id }) => [id, mapping])
		);
		// Two clicks are one import.
		const options = { mappings, decks: [], progress };
		const [one, two] = await Promise.all([
			importWords(sam, options, at(40)),
			importWords(sam, options, at(40))
		]);
		expect(two).toEqual(one);
		return one!;
	};
	const { added } = await again();
	const count = (await listWords(sam.courseId)).length;
	expect(count).toBe(added);
	const [first, second, third] = await listWords(sam.courseId);
	await db.update(words).set({ term: 'otra', key: 'otra' }).where(eq(words.id, first!.id));
	await mergeWords(sam.courseId, second!.id, third!.id);
	await setKnown(sam.courseId, [first!.id], true);
	expect(await again()).toMatchObject({ added: 0 });
	expect(await again(false)).toMatchObject({ added: 0 });
	const list = await listWords(sam.courseId);
	expect(list).toHaveLength(count - 1);
	expect(list.find(({ id }) => id === first!.id)?.level).toBe('known');

	// In Anki they keep their names, or they would be there twice.
	const all = await exportWords(sam, { ...OPTIONS, which: 'all' }, at(40));
	const names = new Set(readPackage(file).notes.map(({ guid }) => guid));
	for (const { guid } of readPackage(all!.file).notes) expect(names).toContain(guid);
});

it('offers a word again when its text, topic or note has changed', async () => {
	const id = await addHouse();
	const changed = async () => (await countExports(sam.courseId)).changed;
	await exportWords(sam, OPTIONS, clockIn('Europe/Warsaw'));
	expect(await changed()).toBe(0);
	await setTopic(sam.courseId, [id], 'Home');
	expect(await changed()).toBe(1);
	await exportWords(sam, OPTIONS, clockIn('Europe/Warsaw'));
	const [other] = await addWords(sam, [{ term: 'la vivienda', meaning: 'mieszkanie' }]);
	await mergeWords(sam.courseId, id, other!.id);
	expect(await changed()).toBe(1);
	// The one that is gone does not come back.
	expect(await addWords(sam, [{ term: 'la vivienda' }])).toEqual([{ id, isNew: false }]);
});

it('reads decks that Anki made', async () => {
	for (const name of ['new.apkg', 'legacy.apkg']) {
		await db.delete(words);
		const file = readFileSync(new URL(`../anki/fixtures/${name}`, import.meta.url));
		const source = readPackage(file);
		await saveImport(sam.courseId, name, file);
		const waiting = await describeImport(sam.courseId, NAMES);
		const mapping = { term: 0, meaning: 1, example: -1, exampleMeaning: -1, note: -1 };
		const mappings = Object.fromEntries(
			waiting!.noteTypes.filter(({ cloze }) => !cloze).map(({ id }) => [id, mapping])
		);
		const done = await importWords(sam, { mappings, decks: [], progress: true }, clockIn('UTC'));
		expect(done!.added).toBeGreaterThan(3);
		const list = await db.select().from(cards);
		const reviewed = source.notes
			.filter(({ noteType }) => mappings[noteType])
			.flatMap(({ cards }) => cards)
			.filter(({ state }) => state === 'review');
		expect(list.filter(({ state }) => state === 'review').length).toBeGreaterThan(0);
		expect(list.filter(({ state }) => state === 'review').length).toBeLessThanOrEqual(reviewed.length);
		for (const { state, stability, difficulty } of list)
			if (state !== 'new') expect(stability && difficulty).toBeGreaterThan(0);
		// They are in Anki already, so there is nothing to give back.
		expect(await countExports(sam.courseId)).toMatchObject({ mine: 0, changed: 0 });
		expect(await describeImport(sam.courseId, NAMES)).toBeNull();
	}
});

it('exports known words as suspended', async () => {
	const id = await addHouse();
	await setKnown(sam.courseId, [id], true);
	const [note] = readPackage((await exportWords(sam, OPTIONS, at(40)))!.file).notes;
	expect(note!.cards.every(({ suspended }) => suspended)).toBe(true);
});

it('guesses what the fields are', () => {
	const guess = (...fields: string[]) => {
		const mapping = guessFields(fields, NAMES);
		const name = (role: keyof Mapping) => fields[mapping[role]];
		return [name('term'), name('meaning'), name('example'), name('exampleMeaning'), name('note')];
	};
	expect(guess('Front', 'Back')).toEqual(['Front', 'Back', undefined, undefined, undefined]);
	expect(guess('ID', 'English', 'Spanish', 'Audio', 'Notes')).toEqual([
		'Spanish',
		'English',
		undefined,
		undefined,
		'Notes'
	]);
	expect(guess('SortKey', 'Prompt', 'Context', 'Answer', 'Meaning', 'Note')).toEqual([
		'Answer',
		'Meaning',
		'Context',
		undefined,
		'Note'
	]);
	expect(guess('Word', 'Example', 'Example meaning', 'Polski')).toEqual([
		'Word',
		'Polski',
		'Example',
		'Example meaning',
		undefined
	]);
});

it('sees which way a card asks', () => {
	const directions = (...fronts: string[]) =>
		guessDirections(
			{
				id: '1',
				name: '',
				cloze: false,
				fields: ['Word', 'Meaning', 'Audio'],
				templates: fronts.map((front) => ({ name: '', front, back: '' }))
			},
			{ term: 0, meaning: 1, example: -1, exampleMeaning: -1, note: -1 }
		);
	expect(directions('{{Meaning}}', '{{#Word}}<b>{{text:Word}}</b>{{/Word}}', '{{Audio}}')).toEqual([
		'produce',
		'recognise',
		null
	]);
	expect(directions('{{Audio}}', '{{Audio}}')).toEqual(['recognise', 'produce']);
});

it('works out the memory of cards from before FSRS', () => {
	const clock = at(40);
	const review = (day: number, rating: Rating, state: 'new' | 'review') => ({
		at: at(day).now,
		rating,
		state
	});
	const replayed = memoryOf({ interval: 30, ease: 2.5 }, [review(0, 4, 'new'), review(8, 3, 'review')], clock);
	expect(replayed.stability).toBeGreaterThan(15);
	const guessed = memoryOf({ interval: 30, ease: 2.5 }, [], clock);
	expect(guessed.stability).toBe(30);
	expect(memoryOf({ interval: 30, ease: 1.3 }, [], clock).difficulty).toBeGreaterThan(
		guessed.difficulty
	);
});

it('writes CSS that Anki can show', () => {
	const css = ankiCss('moss');
	expect(css).toContain("url('_tonguetied-onest-latin.woff2')");
	expect(css).not.toContain('tt-moss');
	expect(css).toMatch(/\.card, .*background: #/);
	expect(css).toMatch(/font: [^;]*vw[^;]*; font: [^;]*cqi/s);
});

it('keeps the latest reviews of a card, however many come', async () => {
	const id = await addHouse();
	const [card] = await db.select().from(cards).where(eq(cards.wordId, id));
	const past = Array.from({ length: 1100 }, (_, minute) => ({
		...{ cardId: card!.id, at: new Date(Date.UTC(2020, 0, 1, 0, minute)), rating: 3 },
		...{ state: 'review' as const, interval: 1 }
	}));
	await db.insert(reviews).values(past);
	const { file } = (await exportWords(sam, OPTIONS, at(1)))!;
	expect(readPackage(file).notes).toHaveLength(1);
	await db.update(cards).set({ state: 'review', due: at(2).now, lastReview: at(1).now });
	const again = (await exportWords(sam, { ...OPTIONS, which: 'all' }, at(1)))!;
	expect(readPackage(again.file).notes[0]!.cards[0]!.reviews.length).toBeLessThanOrEqual(1000);
	await bring(sam, again.file);
	expect(await db.select().from(reviews).where(eq(reviews.cardId, card!.id))).toHaveLength(1000);
});

it('saves everything for those who start from zero, and brings all of it back', async () => {
	const { courseId } = sam;
	const house = await addHouse();
	await answer(sam, house, 4, 0);
	// They knew it when it was proposed, so it has never had a card.
	const [, table, cat] = await addWords(sam, [
		{ term: 'el perro', meaning: 'pies', topic: 'Pets', known: true },
		{ term: 'la mesa', meaning: 'stół', topic: 'My home', ankiGuid: 'from Anki' },
		// Claude has not got round to it yet.
		{ term: 'gato', draft: true }
	]);
	await makeCards(courseId, [table!.id, cat!.id], DIRECTIONS);
	await answer(sam, table!.id, 4, 0);
	await setKnown(courseId, [table!.id], true);
	const saved = (await exportWords(sam, { ...OPTIONS, which: 'whole' }, at(1)))!;
	expect(saved.words).toBe(4);
	// Every note needs a card, or Anki would drop it.
	expect(readPackage(saved.file).notes.every((note) => note.cards.length)).toBe(true);
	// They have it for themselves, and Anki knows nothing of it.
	expect(await countExports(courseId)).toEqual({ all: 2, mine: 1, changed: 1 });

	const all = async () =>
		(await listWords(courseId))
			.map(({ term, meaning, topic, level, draft }) => ({ term, meaning, topic, level, draft }))
			.sort((a, b) => a.term.localeCompare(b.term));
	const before = await all();
	await db.delete(words).where(eq(words.courseId, courseId));
	expect(await bring(sam, saved.file)).toEqual({ added: 4, merged: 0, skipped: 0 });
	expect(await all()).toEqual(before);
	expect(await bring(sam, saved.file)).toEqual({ added: 0, merged: 4, skipped: 0 });
	expect(await all()).toEqual(before);

	// What they turn out not to know after all is asked, whether it had a card or not.
	const back = (await listWords(courseId)).filter(({ level }) => level === 'known');
	await learn(courseId, back.map(({ id }) => id), DIRECTIONS);
	const asked = await db.select().from(cards).where(inArray(cards.wordId, back.map(({ id }) => id)));
	expect(asked).toHaveLength(4);
	expect(asked.some(({ suspended }) => suspended)).toBe(false);
});
