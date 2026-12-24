// Reading with a real database and a stand-in for Claude Code.
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { GOOD_KEY, startFakeElevenLabs } from '../../../test/fake-elevenlabs.ts';
import { makePdf } from '../../../test/pdf.ts';
import { trackUsage } from '../claude.ts';
import { closeDb, db, migrate } from '../db.ts';
import { currentJob, followJob, jobFinished, lastFailure } from '../jobs.ts';
import { currentLearner, describeLearner, type Learner } from '../learner.ts';
import { claudeLimit } from '../limits.ts';
import { answers, cards, courses, texts, type TextRequest } from '../schema.ts';
import {
	createUser,
	setLearningLanguage,
	setLevel,
	setModels,
	setNativeLanguage
} from '../users.ts';
import { Glossary, linkIn, paragraphsOf, SECTIONS, type Gloss } from '../../reading.ts';
import { saveKey } from '../voice/natural.ts';
import { addWords, levelsOf } from '../words/store.ts';
import { importBody, importFiles, importLink } from './import.ts';
import { describeKnown } from '../beginner.ts';
import { findUnit } from '../../path.ts';
import { findOnPage, newOn } from './known.ts';
import {
	addNote,
	addText,
	countPages,
	deleteText,
	fillText,
	findText,
	getBody,
	getPage,
	listNotes,
	listTexts,
	removeNote
} from './store.ts';
import { dropIdea, ensureIdeas, getShelves, ideasJob, listIdeas, renewIdeas } from './ideas.ts';
import {
	wishBehind,
	glossJob,
	lookUp,
	noteJob,
	startGlosses,
	startNote,
	startWriting,
	textJob
} from './writer.ts';

let sam: Learner;

async function newLearner(username: string): Promise<Learner> {
	const user = await createUser(username, 'good-password');
	if (!user) throw new Error('username taken');
	await setLearningLanguage(user.id, 'es');
	await setNativeLanguage(user.id, 'pl');
	await setLevel(user.id, 'es', 'A2');
	return (await currentLearner(user.id))!;
}

const useHelper = async (model: string, teacher = 'opus') => {
	await setModels(sam.userId, teacher, model);
	sam = (await currentLearner(sam.userId))!;
};

async function write(request: TextRequest) {
	const id = await addText(sam.courseId, request);
	startWriting({ id, courseId: sam.courseId, request });
	await jobFinished(textJob(id));
	return id;
}

async function open(body: string) {
	const id = await addText(sam.courseId);
	await fillText(id, sam, { title: 'Un texto', body });
	return { id, page: (await getPage(id, 1))! };
}

/** Imports files and returns what has become of them. */
async function bring(...files: [name: string, data: Buffer | string][]) {
	const sources = files.map(([name, data]) => ({ name, data: new Uint8Array(Buffer.from(data as string)) }));
	const imported = await importFiles(sam, sources, () => true);
	if (!('id' in imported)) return imported;
	await jobFinished(textJob(imported.id));
	const text = await findText(sam.courseId, imported.id);
	return { title: text?.title, body: (await getPage(imported.id, 1))?.body };
}

const PNG = Buffer.from('\x89PNG\r\n\x1a\n', 'latin1');
const JPEG = Buffer.from('\xff\xd8\xff\xe0', 'latin1');

let count = 0;
beforeAll(migrate);
beforeEach(async () => {
	sam = await newLearner(`reader${++count}`);
});
afterAll(closeDb);

it('has a text written, and tells the next one about it', async () => {
	const id = await write({ about: 'cats', length: 'short' });
	expect(await findText(sam.courseId, id)).toMatchObject({ title: 'El gato', position: 1 });
	expect((await getPage(id, 1))?.body).toBe('El gato mira. Ana se dio cuenta.\n\nPide: cats');
	expect(await describeLearner(sam)).toContain('instructions):\n- "El gato"');
	expect((await getPage(await write({ about: '', length: 'long' }), 1))?.body).toContain('Nothing in particular');
});

it('keeps how something is said beside the text, for a voice that can act', async () => {
	const natural = await startFakeElevenLabs();
	vi.stubEnv('ELEVENLABS_URL', natural.url);
	vi.stubEnv('TONGUETIED_SECRET', 'only for tests, and long enough to count');
	try {
		await saveKey(sam.userId, GOOD_KEY, 'es');
		const id = await addText(sam.courseId, { about: 'cats', length: 'short' });
		startWriting({ id, courseId: sam.courseId, request: { about: 'cats', length: 'short' } });
		expect(await followJob(textJob(id)).text()).not.toMatch(/\[sur|surprised/);
		const page = (await getPage(id, 1))!;
		const said = '—¿Otro gato? Aquí ya hay dos —dice Ana.';
		expect(page.body).toBe(`El gato mira. Ana se dio cuenta.\n\nPide: cats\n\n${said}`);
		expect(page.tones).toEqual([{ start: page.body.indexOf(said), tone: 'surprised' }]);
		// What people bring may have brackets of its own.
		expect((await open('Dice [sic] que no.')).page).toMatchObject({ body: 'Dice [sic] que no.', tones: [] });
	} finally {
		vi.unstubAllEnvs();
		await natural.close();
	}
});

describe('a simple text', () => {
	const bodyOf = async (about: string) => (await getPage(await write({ about, length: 'short' }), 1))?.body;

	it('is looked over once more before anybody reads it', async () => {
		const id = await addText(sam.courseId, { about: 'algo raro', length: 'short' });
		startWriting({ id, courseId: sam.courseId, request: { about: 'algo raro', length: 'short' } });
		// Nobody sees a sentence that is another one in a moment.
		expect(await followJob(textJob(id)).text()).not.toContain('El gato mira');
		expect((await getPage(id, 1))?.body).toMatch(/^El gato nos mira\. Ana/);
	});

	it('is there as it was written if that does not work', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		await useHelper('no-second-look');
		expect(await bodyOf('algo raro')).toMatch(/^El gato mira\./);
		vi.restoreAllMocks();
	});

	it('is only looked over for those who read simple ones', async () => {
		await setLevel(sam.userId, 'es', 'B1');
		expect(await bodyOf('algo raro')).toMatch(/^El gato mira\./);
	});

	it('says what every word means at once in the first topics', async () => {
		await setLevel(sam.userId, 'es', 'A1');
		sam = (await currentLearner(sam.userId))!;
		const id = await write({ about: '', length: 'short' });
		await jobFinished(glossJob((await getPage(id, 1))!.id));
		expect((await getPage(id, 1))?.glosses).toEqual(expect.arrayContaining([expect.objectContaining({ base: 'el gato' })]));
	});
});

it('keeps the request when it fails, and can try again', async () => {
	await setModels(sam.userId, 'crash', 'sonnet');
	const id = await write({ about: 'cats', length: 'short' });
	expect(await countPages(id)).toBe(0);
	expect(lastFailure(textJob(id))).toBe('Claude did not answer. Try again.');
	await setModels(sam.userId, 'opus', 'sonnet');
	startWriting((await findText(sam.courseId, id))!);
	await jobFinished(textJob(id));
	expect(await countPages(id)).toBe(1);
});

it('makes a text easier, as another text', async () => {
	const { id } = await open('El gato mira la luna.');
	const easier = await write({ easier: id });
	expect(await findText(sam.courseId, easier)).toMatchObject({ title: 'Más fácil' });
	expect((await getPage(easier, 1))?.body).toBe('Un gato.');
	expect((await getPage(id, 1))?.body).toBe('El gato mira la luna.');
	// The original may be gone by then, or belong to somebody else.
	const stranger = await newLearner(`stranger${count}`);
	const theirs = await addText(stranger.courseId);
	await fillText(theirs, stranger, { title: 'Secret', body: 'El gato mira.' });
	await db.update(texts).set({ title: 'Mine' }).where(eq(texts.id, id));
	expect(await countPages(await write({ easier: theirs }))).toBe(0);
});

it('does not bring a deleted text back', async () => {
	const id = await addText(sam.courseId, { about: '', length: 'short' });
	startWriting({ id, courseId: sam.courseId, request: { about: '', length: 'short' } });
	await deleteText(sam.courseId, id);
	await jobFinished(textJob(id));
	expect(await listTexts(sam.courseId)).toEqual([]);
	expect(lastFailure(textJob(id))).toBeNull();
});

it('explains the words of a page once', async () => {
	const { page } = await open('El gato mira. Ana se dio cuenta.');
	startGlosses(sam, 'Un texto', page);
	await jobFinished(glossJob(page.id));
	const explained = (await getPage(page.textId, 1))!;
	expect(explained.isExplained).toBe(true);
	expect(explained.glosses.map(({ base, start }) => [base, start])).toEqual([
		['darse cuenta', 18],
		['el gato', 3],
		['mirar', 8]
	]);
});

it('looks up a word while the others are being explained', async () => {
	const { page } = await open('El gato mira. Ana se dio cuenta.');
	startGlosses(sam, 'Un texto', page);
	const [gloss] = await Promise.all([
		lookUp(sam, page, { start: 0, text: 'El' }),
		jobFinished(glossJob(page.id))
	]);
	expect(gloss).toMatchObject({ start: 0, text: 'El', base: 'base El', meaning: 'meaning of El' });
	expect((await getPage(page.textId, 1))?.glosses).toHaveLength(4);
	expect(await lookUp(sam, page, { start: 14, text: 'Ana' })).toBeNull();
});

it('explains only what was tapped', async () => {
	const { page } = await open('El gato mira. Ana se dio cuenta.');
	expect(await lookUp(sam, page, { start: 0, text: 'El gato' })).toMatchObject({ start: 0, text: 'El gato' });
	expect(currentJob(glossJob(page.id))).toBeNull();
	// What several words mean together is not what one of them means.
	const explained = (await getPage(page.textId, 1))!;
	expect(new Glossary(explained.glosses).find(3, 'gato')).toBeNull();
	expect(new Glossary(explained.glosses).find(0, 'El gato')).toMatchObject({ asMarked: true });
	expect(await getPage(page.textId, 1)).toMatchObject({ isExplained: false, glosses: [{ text: 'El gato' }] });
});

it('explains nothing twice when two ask at once', async () => {
	const { page } = await open('El gato mira. Ana se dio cuenta.');
	const word = { start: 0, text: 'El' };
	await Promise.all([lookUp(sam, page, word), lookUp(sam, page, word)]);
	expect((await getPage(page.textId, 1))?.glosses).toHaveLength(1);
	for (let device = 0; device < 2; device++) {
		startGlosses(sam, 'Un texto', page);
		await jobFinished(glossJob(page.id));
	}
	expect((await getPage(page.textId, 1))?.glosses).toHaveLength(4);
});

it('does not write into a text that has its words already', async () => {
	const { id } = await open('El gato mira.');
	await fillText(id, sam, { title: 'Otro', body: 'Otro.' });
	expect(await findText(sam.courseId, id)).toMatchObject({ title: 'Un texto' });
	expect(await countPages(id)).toBe(1);
});

it('answers questions about a passage, knowing what was said before', async () => {
	const { id, page } = await open('El gato mira. Ana se dio cuenta.');
	const ask = async (kind: 'explain' | 'question', question = '') => {
		const note = await addNote(page.id, { start: 3, quote: 'gato', kind, question });
		startNote(sam, id, page, note);
		await jobFinished(noteJob(id));
		return note;
	};
	const first = await ask('explain');
	await ask('question', '[debug] why?');
	const [explained, asked] = await listNotes(page.id);
	expect(explained?.answer).toBe('**the passage explained** > **mira bien** look well');
	expect(asked?.answer).toContain('El >>gato<< mira.');
	expect(asked?.answer).toContain('do not repeat it]\n**the passage explained**');
	await removeNote(page.id, first);
	expect(await listNotes(page.id)).toHaveLength(1);
});

it('asks nothing again that was asked before: a passage, a question, an easier text', async () => {
	let calls = 0;
	trackUsage(({ task }) => (calls += Number(task === 'note' || task === 'text')));
	try {
		const body = 'El gato mira. Ana se dio cuenta.';
		const about = async (questions: string[]) => {
			const { id, page } = await open(body);
			for (const question of questions) {
				const kind = question ? 'question' : 'explain';
				startNote(sam, id, page, await addNote(page.id, { start: 3, quote: 'gato', kind, question }));
				await jobFinished(noteJob(id));
			}
			expect((await listNotes(page.id)).every(({ answer }) => answer)).toBe(true);
			return id;
		};
		await about(['', 'why?']);
		expect(calls).toBe(2);
		const id = await about(['', 'why?']);
		expect(calls).toBe(2);
		// What was said before belongs to the question.
		await about(['who?', 'why?']);
		expect(calls).toBe(4);
		// Once more, as they want to read something else.
		await about(['', '']);
		expect(calls).toBe(5);
		const easier = [await write({ easier: id }), await write({ easier: id })];
		// The text, and somebody who looks it over.
		expect(calls).toBe(7);
		expect(await getPage(easier[1]!, 1)).toMatchObject({ body: (await getPage(easier[0]!, 1))!.body });
		// With the texts go the answers that have something of them.
		for (const { id } of await listTexts(sam.courseId)) await deleteText(sam.courseId, id);
		expect(await db.$count(answers, eq(answers.courseId, sam.courseId))).toBe(0);
	} finally {
		trackUsage(() => {});
	}
});

it('looks up what texts and questions are about, but not what a passage means', async () => {
	const id = await write({ about: 'the last match [search]', length: 'short' });
	expect((await findText(sam.courseId, id))?.sources).toHaveLength(3);
	const easier = await write({ easier: id });
	expect((await findText(sam.courseId, easier))?.sources).toHaveLength(3);

	const { id: other, page } = await open('El gato [search] mira.');
	for (const kind of ['question', 'explain'] as const) {
		const note = { start: 3, quote: 'gato [search]', kind, question: kind === 'question' ? 'Who?' : '' };
		startNote(sam, other, page, await addNote(page.id, note));
		await jobFinished(noteJob(other));
	}
	expect((await listNotes(page.id)).map(({ sources }) => sources.length)).toEqual([3, 0]);
});

describe('a link', () => {
	const ARTICLE = `<title>Il gatto del tram - Il Giornale</title><nav><a href="/">Notizie</a></nav>
		<article><h1>Il gatto del tram</h1><p>${'Ogni mattina un gatto aspetta il tram. '.repeat(8)}</p></article>`;
	let [body, type] = ['', ''];
	const server = createServer((_, response) => void response.writeHead(200, { 'content-type': type }).end(body));
	let link: URL;
	beforeAll(async () => {
		await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
		link = new URL(`http://127.0.0.1:${(server.address() as AddressInfo).port}/un%20gatto%zz`);
	});
	afterAll(() => server.close());
	const open = (what: string, as = 'text/html; charset=utf-8') => {
		[body, type] = [what, as];
		return importLink(sam, link, () => true, () => true);
	};

	it('is found in what was pasted', () => {
		expect(linkIn(' https://www.ilpost.it/2026/12/23/gatti/?a=1#b\n')?.href).toBe('https://www.ilpost.it/2026/12/23/gatti/?a=1#b');
		expect(linkIn('ilpost.it/gatti')?.href).toBe('https://ilpost.it/gatti');
		expect(linkIn('www.café.fr')?.hostname).toBe('www.xn--caf-dma.fr');
		for (const text of ['', 'ciao', 'Ciao.', 'Ho letto https://ilpost.it oggi', 'https://a.it https://b.it', 'http://', 'ciao.\nit'])
			expect([text, linkIn(text)]).toEqual([text, null]);
	});

	it('becomes a text with its title and where it is from', async () => {
		const imported = await open(ARTICLE);
		if (!('id' in imported)) throw new Error('Not imported');
		expect(await findText(sam.courseId, imported.id)).toMatchObject({ title: 'Il gatto del tram', request: null, sources: [link.href] });
		expect(await getBody(imported.id)).toMatch(/^Ogni mattina.*tram\.$/);
		const plain = await open('Llueve mucho hoy.\n\nY mañana también.', 'text/plain');
		if (!('id' in plain)) throw new Error('Not imported');
		expect(await findText(sam.courseId, plain.id)).toMatchObject({ sources: [link.href] });
	});

	it('says in plain words what cannot be read', async () => {
		const paid = '<script type="application/ld+json">{"isAccessibleForFree":false}</script>';
		const video = '<meta property="og:type" content="video.other">';
		for (const [page, problem] of [
			['<div id="root"></div>', 'found no article'],
			[ARTICLE + paid, 'Only the beginning'],
			[ARTICLE + video, 'a video']
		] as const)
			expect(await open(page)).toMatchObject({ problem: expect.stringContaining(problem) });
		expect(await open('x', 'video/mp4')).toEqual({ problem: expect.stringContaining('nothing to read') });
		// Without being trusted, it is somewhere in the network of the server.
		expect(await importLink(sam, link, () => true)).toEqual({ problem: expect.stringContaining('open to everybody') });
	});
});

it('takes in pasted text', async () => {
	const imported = await importBody(sam, `El gato\n\n${'Llueve mucho hoy. '.repeat(300)}`);
	if (!('id' in imported)) throw new Error('not imported');
	expect((await listTexts(sam.courseId))[0]).toMatchObject({ title: 'El gato', pages: 4 });
	expect(await importBody(sam, ' \n … \n')).toEqual({ problem: 'There is no text in it.' });
	expect(await importBody(sam, 'a'.repeat(2_000_000))).toHaveProperty('problem');
});

it('reads text files, whatever they are written in', async () => {
	const body = 'El niño comía piñas y miraba las olas del mar, sin prisa.';
	const expected = { title: 'el niño', body };
	expect(await bring(['el_niño.txt', body])).toEqual(expected);
	expect(await bring(['el_niño.txt', Buffer.from(body, 'latin1')])).toEqual(expected);
	expect(await bring(['el_niño.txt', Buffer.from(`\ufeff${body}`, 'utf16le')])).toEqual(expected);
	expect(await bring(['program.exe', Buffer.from([77, 90, 0, 1])])).toHaveProperty('problem');
});

it('has photos copied, in their order', async () => {
	const { body } = (await bring(['1.png', PNG], ['2.txt', JPEG])) as { body: string };
	expect(body).toContain('image image/png \x89PNG'.replace('\x89', '').slice(0, 15));
	expect(body.indexOf('image/png')).toBeLessThan(body.indexOf('image/jpeg'));
	expect(await bring(['1.png', PNG], ['2.txt', 'hola'])).toEqual({
		problem: 'Choose one file, or several photos.'
	});
	const many = Array.from({ length: 11 }, (): [string, Buffer] => ['1.png', PNG]);
	expect(await bring(...many)).toEqual({ problem: 'At most 10 photos at once.' });
	expect(await bring(['1.heic', '\0\0\0\x18ftypheic'])).toHaveProperty('problem');
	expect(await bring(['1.png', Buffer.concat([PNG, Buffer.alloc(6 * 1024 * 1024)])])).toEqual({
		problem: 'A photo is too big. Make it smaller than 5 MB.'
	});
});

it('keeps nothing of a photo that was copied once the text is deleted', async () => {
	const [photo] = [await importFiles(sam, [{ name: 'a.png', data: PNG }], () => true)];
	if (!('id' in photo)) throw new Error('not imported');
	await jobFinished(textJob(photo.id));
	const copies = () => db.$count(answers, eq(answers.courseId, sam.courseId));
	expect(await copies()).toBe(1);
	await deleteText(sam.courseId, photo.id);
	expect(await copies()).toBe(0);
});

it('says when there is nothing to read on a photo', async () => {
	await useHelper('nothing');
	const imported = await importFiles(sam, [{ name: 'a.png', data: PNG }], () => true);
	const { id } = imported as { id: string };
	await jobFinished(textJob(id));
	expect(lastFailure(textJob(id))).toBe('There is no text in it.');
	expect(await importFiles(sam, [{ name: 'a.png', data: PNG }], () => false)).toHaveProperty('later');
	// Not more than two at once, as the files are in memory until Claude has read them.
	const copies = await Promise.all([1, 2, 3].map(() => importFiles(sam, [{ name: 'a.png', data: PNG }], () => true)));
	expect(copies.filter((one) => 'id' in one)).toHaveLength(2);
	for (const one of copies) if ('id' in one) await jobFinished(textJob(one.id));
	expect(await bring(['a.png', PNG])).toHaveProperty('title');
});

it('has a short PDF copied, and reads it itself if Claude cannot', async () => {
	const line = 'Un gato gris se sienta todos los días delante de la tienda.';
	const pdf = makePdf([[[50, 500, 'El gato'], [50, 460, line], [50, 444, line]]]);
	expect((await bring(['a.pdf', pdf])) as object).toMatchObject({
		title: 'Una foto',
		body: expect.stringContaining('document application/pdf %PDF')
	});
	await useHelper('crash');
	expect(await bring(['a.pdf', pdf])).toEqual({ title: 'El gato', body: `${line} ${line}` });
	// The stamp on a scan is not what they wanted to read.
	const scan = await bring(['a.pdf', makePdf([[[50, 20, 'Scanned with CamScanner']]])]);
	expect(scan).toEqual({ title: '', body: undefined });
	expect(await bring(['a.pdf', '%PDF-nothing'])).toHaveProperty('problem');
});

it('reads a long PDF without Claude, unless it is a scan', async () => {
	const letters = [...'abcdefghijklmnop'];
	const pages = letters.map((letter) =>
		Array.from({ length: 10 }, (_, index): [number, number, string] => [
			50,
			500 - index * 16,
			`Una línea bastante larga de un libro, ${letter}${letters[index]}, que sigue.`
		])
	);
	await useHelper('crash');
	expect(await bring(['mi_libro.pdf', makePdf(pages)])).toMatchObject({
		title: 'mi libro',
		body: expect.stringContaining('Una línea bastante larga de un libro, ab, que sigue.')
	});
	expect(await bring(['scan.pdf', makePdf(Array(16).fill([]))])).toEqual({
		problem: 'This PDF is a scan. Import at most 15 pages at once.'
	});
});

const allIdeas = () => Promise.all(SECTIONS.map(({ kind }) => jobFinished(ideasJob(sam.courseId, kind))));
const titlesOf = async () => (await listIdeas(sam)).story.map(({ title }) => title);

it('fills every section with ideas, and stands ours in until then', async () => {
	const ours = await listIdeas(sam);
	for (const { kind } of SECTIONS) expect(ours[kind].filter(({ isOurs }) => isOurs)).toHaveLength(6);
	await ensureIdeas(sam);
	await allIdeas();
	const ideas = await listIdeas(sam);
	for (const { kind } of SECTIONS) expect(ideas[kind].filter(({ isOurs }) => !isOurs)).toHaveLength(8);
	expect(ideas.letter[0]).toEqual({ title: 'A cat at the market', drawing: 'cat' });
	await dropIdea(sam.courseId, 'A cat at the market');
	expect(await titlesOf()).not.toContain('A cat at the market');
});

it('does not show a cover of ours again once it has been written', async () => {
	const [first = ''] = await titlesOf();
	await write({ about: first, length: 'short', kind: 'story' });
	expect(await titlesOf()).not.toContain(first);
});

it('does not put back what was written while others were thought of', async () => {
	await ensureIdeas(sam);
	await addText(sam.courseId, { about: 'A cat at the market', length: 'short' });
	await dropIdea(sam.courseId, 'A cat at the market');
	await allIdeas();
	expect(await titlesOf()).toContain('A lost key');
	expect(await titlesOf()).not.toContain('A cat at the market');
});

it('shows others at once when there are some, and thinks of more', async () => {
	await ensureIdeas(sam);
	await allIdeas();
	const [before, letters] = [await titlesOf(), (await listIdeas(sam)).letter];
	expect(await renewIdeas(sam, 'story')).toBe('there');
	expect(await titlesOf()).toEqual(before.slice(4));
	await allIdeas();
	expect(await titlesOf()).toHaveLength(12);
	expect((await listIdeas(sam)).letter).toEqual(letters);
});

it('takes ideas from before there were sections for none', async () => {
	await db.update(courses).set({ textIdeas: ['A strike'] as never }).where(eq(courses.id, sam.courseId));
	expect((await listIdeas(sam)).story).toHaveLength(6);
	await ensureIdeas(sam);
	await allIdeas();
	expect(Object.keys(await getShelves(sam.courseId)).sort()).toEqual(['article', 'letter', 'story']);
});

it('keeps the ideas there are when there are no others', async () => {
	await useHelper('sonnet', 'crash');
	const story = [{ title: 'A strike at the harbour', drawing: 'boat' as const }];
	await db.update(courses).set({ textIdeas: { story } }).where(eq(courses.id, sam.courseId));
	expect(await renewIdeas(sam, 'story')).toBe('awaited');
	await allIdeas();
	expect(await getShelves(sam.courseId)).toEqual({ story });
	while (claudeLimit.hit(sam.userId));
	expect(await renewIdeas(sam, 'story')).toBeNull();
	expect(await getShelves(sam.courseId)).toEqual({ story });
});

it('goes on only with what is a story, also one that was made easier', async () => {
	const kindOf = async (id: string) => (await wishBehind((await findText(sam.courseId, id))!))?.kind;
	const story = await write({ about: '', length: 'short', kind: 'story' });
	const easier = await write({ easier: story });
	expect([await kindOf(story), await kindOf(easier)]).toEqual(['story', 'story']);
	const { id: brought } = await open('El gato mira.');
	expect(await kindOf(brought)).toBeUndefined();
	const next = await write({ about: '', length: 'short', kind: 'story', after: brought });
	expect((await getPage(next, 1))?.body).not.toContain('the story so far');
});

it('goes on with a story, as long as it is there', async () => {
	const wish = { about: '', length: 'short', kind: 'story' } as const;
	const first = await write({ ...wish, about: '[debug]' });
	const second = await write({ ...wish, after: first });
	expect((await getPage(second, 1))?.body).toContain('Pide: the story so far');
	await deleteText(sam.courseId, first);
	const other = await write({ ...wish, after: first });
	expect((await getPage(other, 1))?.body).toContain('Pide: Nothing in particular.');
});

it('has no ideas for how they were before the settings were changed', async () => {
	await ensureIdeas(sam);
	await setLevel(sam.userId, 'es', 'B2');
	await allIdeas();
	expect(await getShelves(sam.courseId)).toEqual({});
});

it('does not ask again at once when there are no ideas in the answer', async () => {
	await useHelper('sonnet', 'no-ideas');
	await ensureIdeas(sam);
	await allIdeas();
	expect(await getShelves(sam.courseId)).toEqual({});
	await ensureIdeas(sam);
	expect(currentJob(ideasJob(sam.courseId, 'story'))).toBeNull();
});

it('leaves it to Claude what a topic becomes, and remembers what it has', async () => {
	const id = await write({ about: '[letter] a neighbour', length: 'short' });
	const text = await findText(sam.courseId, id);
	expect(text?.request).toMatchObject({ kind: 'letter' });
	expect((await getPage(id, 1))?.body).not.toMatch(/letter\n/);
});

it('keeps texts away from others', async () => {
	const { id, page } = await open('El gato mira.');
	const eva = await newLearner(`eva${count}`);
	expect(await findText(eva.courseId, id)).toBeNull();
	await deleteText(eva.courseId, id);
	expect(await getPage(id, 1)).toMatchObject({ id: page.id });
	for (const number of [0, -1, 2, 1e12, NaN]) expect(await getPage(id, number)).toBeNull();
	expect(await findText(sam.courseId, 'not-an-id')).toBeNull();
});

it('knows the words of a page in every form that is explained, and how well', async () => {
	const body = 'Por favor, dos manzanas. Una manzana, un favor.';
	const glosses: Gloss[] = [
		{ start: 15, text: 'manzanas', base: 'la manzana', meaning: 'jabłko', note: '' }
	];
	const [please, apple] = await addWords(
		sam,
		[
			{ term: 'por favor', meaning: 'proszę' },
			{ term: 'la manzana', meaning: 'jabłko' }
		],
		['recognise']
	);
	if (!please || !apple) throw new Error('not saved');
	const paragraphs = paragraphsOf(body, 'es');
	const marked = async (all: Gloss[]) => {
		const { known } = await findOnPage(sam, { body, glosses: all }, paragraphs);
		return paragraphs
			.flatMap(({ tokens }) => tokens)
			.flatMap(({ start, text }) => (known.has(start) ? [[text, known.get(start)]] : []));
	};
	// The space in it, too. "favor" alone is another word.
	const phrase = ['Por', ' ', 'favor'].map((text) => [text, please.id]);
	expect(await marked(glosses)).toEqual([...phrase, ['manzanas', apple.id], ['manzana', apple.id]]);
	// Until it is explained, nobody knows what "manzanas" is.
	expect(await marked([])).toEqual([...phrase, ['manzana', apple.id]]);

	const levels = () => levelsOf([please.id, apple.id]);
	expect([...(await levels()).values()]).toEqual(['saved', 'saved']);
	await db.update(cards).set({ state: 'review', interval: 10 }).where(eq(cards.wordId, apple.id));
	expect((await levels()).get(apple.id)).toBe('familiar');
	expect(await levelsOf([])).toEqual(new Map());
});

it('says what is new to a beginner, once it is explained', () => {
	const phrases = [{ text: 'Buongiorno.' }, { text: 'Bene, grazie.' }];
	const known = describeKnown([], findUnit('first-words')!, 'it', [{ unit: 'first-words', phrases }]);
	const gloss = (text: string, meaning: string) => ({ start: 0, text, base: text.toLowerCase(), meaning, note: '' });
	const page = { body: 'Ada: Buongiorno, Marco!\n\nMarco: Prego! Bene?', glosses: [gloss('Buongiorno', 'dzień dobry'), gloss('Prego', 'proszę')] };
	expect(newOn(page, known, 'it')).toEqual([{ text: 'Prego', means: 'proszę' }]);
	expect(newOn({ ...page, glosses: [] }, known, 'it')).toEqual([]);
	expect(newOn(page, { ...known, isNew: false }, 'it')).toEqual([]);
	expect(newOn(page, null, 'it')).toEqual([]);
});
