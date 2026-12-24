// Talks to the production build over HTTP, the way a browser without JavaScript does.
import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { createServer, type AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { chaptersOf } from './lib/path.ts';
import { azureKey, startFakeAzure } from './test/fake-azure.ts';
import { GOOD_KEY, startFakeElevenLabs } from './test/fake-elevenlabs.ts';
import { startFakeVoice } from './test/fake-voice.ts';
import { recordingOf } from './test/recording.ts';

/** One that is free, as others may be running these tests, too. */
const PORT = await new Promise<string>((resolve) => {
	const server = createServer().listen(0, () => {
		const { port } = server.address() as AddressInfo;
		server.close(() => resolve(String(port)));
	});
});
const ORIGIN = `http://localhost:${PORT}`;
const PASSWORD = 'good-password';
let server: ChildProcess;
let voice: Awaited<ReturnType<typeof startFakeVoice>>;
let natural: Awaited<ReturnType<typeof startFakeElevenLabs>>;
let azure: Awaited<ReturnType<typeof startFakeAzure>>;
let counter = 0;
let addresses = 0;

beforeAll(async () => {
	[voice, natural, azure] = await Promise.all([startFakeVoice(), startFakeElevenLabs(), startFakeAzure()]);
	const more = {
		...{ PORT, ORIGIN, BODY_SIZE_LIMIT: '100M', ADDRESS_HEADER: 'x-address' },
		...{ VOICE_URL: voice.url, ELEVENLABS_URL: natural.url, AZURE_SPEECH_URL: azure.url },
		TONGUETIED_SECRET: 'only for tests, and long enough to count'
	};
	server = spawn('node', ['build'], {
		env: { ...process.env, ...more },
		stdio: ['ignore', 'ignore', 'inherit']
	});
	await vi.waitFor(async () => expect((await fetch(`${ORIGIN}/health`)).status).toBe(200), {
		timeout: 15_000,
		interval: 100
	});
}, 20_000);

afterAll(async () => {
	server.kill('SIGKILL');
	await Promise.all([voice.close(), natural.close(), azure.close()]);
});

class Browser {
	/** One address can only sign up so many times. */
	address = `10.0.0.${++addresses}`;
	cookie = '';
	setCookie = '';

	async #request(path: string, init: RequestInit = {}) {
		const response = await fetch(ORIGIN + path, {
			...init,
			redirect: 'manual',
			headers: {
				...{ accept: 'text/html', origin: ORIGIN, cookie: this.cookie },
				'x-address': this.address,
				...init.headers
			}
		});
		const set = response.headers.get('set-cookie');
		if (set) {
			this.setCookie = set;
			const pairs = [this.cookie, ...response.headers.getSetCookie().map((one) => one.split(';')[0] ?? '')];
			const all = pairs.join('; ').split('; ').filter(Boolean);
			const latest = [...new Map(all.map((pair) => [pair.split('=')[0], pair])).values()];
			// An empty one has just been deleted.
			this.cookie = latest.filter((pair) => !pair.endsWith('=')).join('; ');
		}
		return {
			status: response.status,
			location: response.headers.get('location'),
			headers: response.headers,
			// Without the comments Svelte leaves between its blocks.
			html: (await response.text()).replace(/<!--.*?-->/g, '')
		};
	}

	get = (path: string, headers = {}) => this.#request(path, { headers });
	upload = (path: string, fields: Record<string, Blob | string>, fileName = 'deck.apkg') => {
		const body = new FormData();
		for (const [name, field] of Object.entries(fields)) {
			if (typeof field === 'string') body.set(name, field);
			else body.set(name, field, fileName);
		}
		return this.#request(path, { method: 'POST', body });
	};
	async download(path: string, fields: Record<string, string>) {
		const response = await fetch(ORIGIN + path, {
			method: 'POST',
			body: new URLSearchParams(fields),
			headers: { origin: ORIGIN, cookie: this.cookie }
		});
		expect(response.headers.get('content-disposition')).toMatch(/^attachment; filename="[\w.-]+"$/);
		return response.blob();
	}
	post = (path: string, fields: Record<string, string> | [string, string][], headers = {}) =>
		this.#request(path, { method: 'POST', body: new URLSearchParams(fields), headers });
}

async function signUp() {
	const browser = new Browser();
	const username = `person${++counter}`;
	const response = await browser.post('/signup', { username, password: PASSWORD });
	expect(response).toMatchObject({ status: 303, location: '/today' });
	return { browser, username };
}

/** Signed in and ready for lessons. */
async function setUp() {
	const { browser } = await signUp();
	const choose = (what: string, choice: string) => browser.post(`/settings/${what}`, { choice });
	expect((await choose('native', 'pl')).location).toBe('/settings/language');
	expect((await choose('language', 'es')).location).toBe('/settings/level');
	// Nothing is left to ask, so they are shown their first phrases.
	expect((await choose('level', 'A1')).location).toBe('/learn/first-words');
	return browser;
}

async function startLesson(browser: Browser, text = 'the time') {
	const { status, location } = await browser.post('/lessons?/start', { about: text });
	expect(status).toBe(303);
	return location ?? '';
}

const settles = (browser: Browser, path: string, text: string) =>
	vi.waitFor(async () => expect((await browser.get(path)).html).toContain(text), {
		timeout: 20_000,
		interval: 50
	});

it('keeps strangers out of everything behind the sign-in', async () => {
	const stranger = new Browser();
	const signIn = { status: 303, location: '/login' };
	const lesson = '/lessons/01a29ee7-6456-7a1f-ae02-a97d0eeb5820';
	const clip = '/listening/01a29ee7-6456-7a1f-ae02-a97d0eeb5820';
	const practice = '/practice/01a29ee7-6456-7a1f-ae02-a97d0eeb5820';
	for (const path of ['/settings', '/settings/native', '/settings/you', '/settings/teacher', '/settings/claude', '/today', '/lessons', '/lessons/speak', '/today/events', lesson, `${lesson}/events`, '/words', '/words/new', '/words/own', '/reading', '/reading/new', '/settings/reading', '/reading/own', '/words/review', '/words/anki', '/words/events', '/settings/words', '/settings/listening', '/settings/listening/add/woman', '/voice/library/Carmen0000000000', '/listening', '/listening/new?form=story', clip, `${clip}/events`, `${clip}/sound/0`, '/voice/es/woman?text=Hola', '/practice', practice, `${practice}/events`, '/settings/practice', '/path', '/progress', '/settings/path', '/settings/account', '/settings/language/delete', '/settings/start-over', '/settings/start-over/path', '/settings/start-over/zero'])
		expect(await stranger.get(path)).toMatchObject(signIn);
	for (const action of ['/say', `${lesson}?/putRight`, '/settings/level', '/settings/you', '/settings/password', '/settings/teacher?/style', '/settings/teacher?/corrections', '/settings/claude?/connect', '/settings/claude?/code', '/learn?/start', '/learn/first-words?/write', '/learn/first-words?/pass', '/learn/first-words?/answer', '/learn/first-words?/save', '/learn/first-words?/again', '/lessons?/start', '/lessons?/how', '/lessons?/quiet', `${lesson}?/send`, `${lesson}?/ask`, `${lesson}?/rename`, `${lesson}?/delete`, '/settings/account', '/settings/language/delete', '/settings/start-over/path', '/settings/start-over/zero', '/words?/delete', '/words/new?/start', '/words/own', '/reading?/start', '/reading?/other', '/reading?/marks', '/reading/new?/start', '/settings/reading', '/reading/own', '/words/anki/export', '/settings/words?/design', '/listening?/start', '/listening/new?/start', `${clip}?/answer`, `${clip}?/delete`, '/practice?/start', `${practice}?/answer`, `${practice}?/dispute`, `${practice}?/later`, '/pronunciation', '/pronunciation/right', '/pronunciation/soon', '/pronunciation/tip', '/meanwhile', '/settings/practice', '/settings/listening?/connect', '/settings/listening?/speed', '/settings/listening?/voices', '/settings/listening?/limit', '/settings/claude?/web', '/settings/words?/direction', '/settings/listening?/remove', '/settings/listening?/judge', '/settings/listening?/connectAzure', '/settings/listening?/removeAzure', '/settings/listening?/told', '/settings/listening/add/woman', '/settings/path', '/path?/start', '/path?/undo', '/path?/knowAll', '/path?/undoAll', '/path?/next'])
		expect(await stranger.post(action, {})).toMatchObject(signIn);
});

it('signs up with a cookie that scripts cannot read', async () => {
	const { browser } = await signUp();
	expect(browser.setCookie).toMatch(/HttpOnly/i);
	expect(browser.setCookie).toMatch(/SameSite=Lax/i);
	expect(await browser.get('/')).toMatchObject({ status: 303, location: '/today' });
	for (const path of ['/today', '/settings'])
		expect(await browser.get(path)).toMatchObject({ status: 303, location: '/settings/native' });
	expect((await browser.get('/settings/native')).html).toContain('I speak');
	expect(await browser.get('/settings/level')).toMatchObject({ location: '/settings/language' });
	expect((await browser.get('/settings/nothing')).status).toBe(404);
});

it('explains what is wrong with a sign-up', async () => {
	const { username } = await signUp();
	const other = new Browser();
	const short = await other.post('/signup', { username: 'someone', password: 'abc' });
	expect(short.status).toBe(400);
	expect(short.html).toContain('at least 8 characters');
	const taken = await other.post('/signup', {
		username: username.toUpperCase(),
		password: PASSWORD
	});
	expect(taken.status).toBe(409);
	expect(other.cookie).toBe('');
});

it('saves settings and refuses wrong ones', async () => {
	const browser = await setUp();
	const save = async (path: string, fields: Record<string, string>) =>
		(await browser.post(`/settings/${path}`, fields)).status;
	const you = { name: ' <b>Sam</b> ', interests: 'climbing\r\njazz' };
	expect(await save('you', you)).toBe(200);
	expect(await save('claude?/models', { teacher: 'fable', helper: 'haiku' })).toBe(200);
	expect(await save('teacher?/style', { style: 'cheeky' })).toBe(200);
	expect(await browser.post('/settings/level', { choice: 'A2' })).toMatchObject({ location: '/settings' });

	expect(await save('language', { choice: 'xx' })).toBe(400);
	expect(await save('language', { choice: 'pl' })).toBe(400);
	expect(await save('native', { choice: 'es' })).toBe(400);
	expect(await save('level', { choice: 'D1' })).toBe(400);
	expect(await save('you', { ...you, interests: 'x'.repeat(1001) })).toBe(400);
	expect(await save('you', { ...you, name: ' ' })).toBe(400);
	expect(await save('claude?/models', { teacher: '--resume', helper: 'haiku' })).toBe(400);
	expect(await save('teacher?/style', { style: 'rude' })).toBe(400);

	const shows = async (path: string, ...values: string[]) => {
		const { html } = await browser.get(`/settings${path}`);
		for (const value of values) expect(html).toContain(value);
	};
	await shows('', 'Polish', 'Spanish', 'A2 Elementary', 'Cheeky');
	await shows('/you', 'value="&lt;b>Sam&lt;/b>"', 'climbing\njazz');
	await shows('/claude', 'value="fable"', 'value="haiku"');
	await shows('/native', 'name="choice" value="pl" aria-pressed="true"');
	await shows('/language', 'name="choice" value="es" aria-pressed="true"');
	// Nobody learns what they speak.
	expect((await browser.get('/settings/language')).html).not.toContain('value="pl"');
	await shows('/teacher', 'name="style" value="cheeky" aria-pressed="true"');
});

it('teaches Polish to those who do not speak it', async () => {
	const { browser } = await signUp();
	await browser.post('/settings/native', { choice: 'de' });
	const { html } = await browser.get('/settings/language');
	expect(html).toContain('name="choice" value="pl"');
	expect(html).not.toContain('value="de"');
	expect((await browser.post('/settings/language', { choice: 'pl' })).location).toBe('/settings/level');
	expect((await browser.post('/settings/level', { choice: 'A1' })).location).toBe('/learn/first-words');
	expect((await browser.get('/today')).html).toContain('Say hello and goodbye');
});

it('lets only the first account connect Claude', async () => {
	await signUp();
	const browser = await setUp();
	expect((await browser.get('/settings/claude')).html).not.toContain('?/connect');
	for (const action of ['connect', 'code', 'cancel'])
		expect((await browser.post(`/settings/claude?/${action}`, { code: 'good#code' })).status).toBe(403);
});

it('teaches a lesson to a browser without JavaScript', async () => {
	const browser = await setUp();
	const lesson = await startLesson(browser);
	await settles(browser, lesson, 'Hola</strong> &lt;b>there&lt;/b>');

	const sent = await browser.post(`${lesson}?/send`, { text: 'son la una' });
	expect(sent.html).toContain('http-equiv="refresh"');
	await settles(browser, lesson, 'es</ins> la una');
	expect((await browser.get(lesson)).html).toContain('One hour.<br/>Not two.');
	expect((await browser.post(`${lesson}?/send`, { text: ' ' })).status).toBe(400);

	await browser.post(`${lesson}?/finish`, {});
	await settles(browser, lesson, 'You can say what time it is.');
	expect((await browser.get('/lessons')).html).toContain('A lesson');
	expect((await browser.post(`${lesson}?/rename`, { name: ' ' })).status).toBe(400);
	await browser.post(`${lesson}?/rename`, { name: 'Clocks' });
	expect((await browser.get('/lessons')).html).toContain('Clocks');
	expect((await browser.get('/settings/you')).html).toContain('climbing');
});

it('plays scenes and chats, in writing for those without a voice', async () => {
	const browser = await setUp();
	const talk = async () => (await browser.get('/lessons')).html;
	expect(await talk()).toMatch(/value="write" aria-pressed="true"/);
	expect((await browser.post('/lessons?/how', { how: 'speak' })).location).toBe('/lessons/speak');
	expect((await browser.get('/lessons/speak')).html).toContain('href="/settings/listening"');
	await browser.post('/lessons?/how', { how: 'write' });
	expect(browser.setCookie).toMatch(/^talk=write;/);

	const { location: scene = '' } = await browser.post('/lessons?/start', { topic: 'scene:bar' });
	expect((await browser.post('/lessons?/start', { topic: 'scene:bar' })).location).toBe(scene);
	await settles(browser, scene ?? '', 'there&lt;');
	expect((await browser.get(scene ?? '')).html).toMatch(/<h1[^>]*>[^<]*Order at a bar/);
	// Nobody has said anything in it, so there is nothing to go on with.
	expect(await talk()).not.toContain('You stopped here');
	await browser.post(`${scene}?/send`, { text: 'un café' });
	await settles(browser, '/lessons', 'You stopped here today');
	expect(await talk()).toMatch(new RegExp(`href="${scene}"[^>]*>Go on talking`));
	// The lesson of their topic is still one tap away.
	expect(await talk()).toContain('Or start “First words”');

	const { location: chat = '' } = await browser.post('/lessons?/start', { topic: 'chat:day' });
	await settles(browser, chat ?? '', 'there&lt;');
	expect((await browser.get('/lessons?scenes')).html).toContain('value="scene:restaurant"');
	expect(await talk()).not.toContain('value="scene:restaurant"');
	// Whoever just wants to talk need not say what about.
	const { location: free = '' } = await browser.post('/lessons?/start', { about: ' ' });
	expect(free).toMatch(/^\/lessons\/[\w-]+$/);
	expect(free).not.toBe(chat);
	expect((await browser.post('/lessons?/start', { topic: 'chat:any' })).location).toBe(free);
});

it('shows what to say before it asks for it, without JavaScript', async () => {
	const browser = await setUp();
	const at = '/learn/first-words';
	const page = async () => (await browser.get(at)).html;
	const other = await setUp();
	await settles(browser, at, 'New phrases');
	const first = await page();
	expect(first).toMatch(/¡Hola![^]*Hello![^]*To anybody, at any time\.[^]*Got it/);
	expect(first).not.toContain('What does it mean?');
	expect((await browser.get('/today')).html).toMatch(/Your first lesson[^]*learning/);
	// What comes later is not there yet, and a question never brings its answer along.
	for (const later of ['Me llamo', 'The rule', 'accepted']) expect(await page()).not.toContain(later);
	expect((await browser.post(`${at}?/pass`, { part: 'x' })).status).toBe(400);
	await browser.post(`${at}?/pass`, { part: '0' });
	await settles(browser, at, 'What does it mean?');
	const asked = await page();
	expect(asked).toMatch(/What does it mean\?[^]*¡Adiós!/);
	expect(asked).not.toContain('When you leave for longer.');
	expect((await browser.get(`${at}?look`)).html).toMatch(/When you leave for longer\.[^]*Back to the question/);
	expect((await browser.post(`${at}?/answer`, { number: '99', answer: 'x' })).status).toBe(404);

	const wrong = (await browser.post(`${at}?/answer`, { number: '1', answer: 'Hello!' })).html;
	expect(wrong).toMatch(/Not quite[^]*When you leave for longer\.[^]*Next/);
	const right = (await browser.post(`${at}?/answer`, { number: '2', answer: '¡Hola!' })).html;
	expect(right).toMatch(/>Right</);
	// The wrong one is back, before anything new.
	expect(await page()).toMatch(/What does it mean\?[^]*¡Adiós!/);
	const back = /name="number" value="(\d+)"/.exec(await page())![1]!;
	await browser.post(`${at}?/answer`, { number: back, answer: 'Goodbye!' });
	expect(await page()).toMatch(/New phrases[^]*Me llamo Ana\./);

	// To the end, without knowing anything.
	for (let turn = 0; turn < 40 && !(await page()).includes('You can say this now'); turn++) {
		const html = await page();
		const part = /name="part" value="(\d+)"/.exec(html)?.[1];
		const number = /name="number" value="(\d+)"/.exec(html)?.[1];
		if (part) await browser.post(`${at}?/pass`, { part });
		else await browser.post(`${at}?/answer`, { number: number!, skip: '1' });
	}
	expect(await page()).toMatch(/You can say this now[^]*Save as words[^]*Talk about it/);
	expect((await browser.post(`${at}?/save`, {})).html).toContain('In your words');
	expect((await browser.get('/words')).html).toContain('¿Cómo te llamas?');
	expect((await browser.get('/today')).html).toContain('step 2 of 5');
	expect((await browser.get('/lessons')).html).toMatch(/Guided[^]*¡Hola! · ¡Adiós![^]*Just talk/);
	const { location: talk = '' } = await browser.post('/lessons?/start', { unit: 'first-words' });
	await settles(browser, talk ?? '', 'You meet a friend.');

	expect((await browser.post(`${at}?/again`, {})).location).toBe(at);
	expect(await page()).toContain('New phrases');
	expect((await browser.get('/learn')).location).toBe(at);
	expect((await browser.get('/learn/no-such-unit')).status).toBe(404);
	// Any other topic can be learned too, and nobody sees what somebody else does.
	expect((await browser.get('/learn/numbers')).html).toMatch(/What you can do then[^]*Start learning/);
	expect((await other.get(at)).html).not.toContain('You can say this now');
});

it('goes along the path, and only as far as somebody wants', async () => {
	const browser = await setUp();
	const today = async () => (await browser.get('/today')).html;
	const act = (action: string, unit: string) => browser.post(`/path?/${action}`, { unit });
	const begin = () => browser.post('/lessons?/start', { unit: 'first-words' });
	// Its phrases are written since their last answer. Whoever talks right away is asked for nothing else.
	expect(await today()).toMatch(/Your first lesson[^]*Say hello and goodbye[^]*(Start|Go on) learning/);
	// There is one lesson of a unit at a time.
	const lesson = (await begin()).location ?? '';
	await settles(browser, lesson, 'there&lt;');
	expect((await browser.get(lesson)).html).not.toContain('You:');
	expect((await browser.get('/lessons')).html).toMatch(/Learn the first phrases[^]*Talk right away/);
	expect(await today()).toMatch(/Learn[^]*Talk[^]*Practise[^]*Listen[^]*Read/);
	for (const place of ['practice', 'listening', 'reading'])
		expect((await browser.get(`/${place}`)).html).toMatch(/name="unit" value="first-words"/);
	expect((await browser.get('/words')).html).toMatch(/action="\/words\/new\?\/start"[^]*value="first-words"/);

	// What they do in a unit decides what is next. A lesson about something else does not count.
	await settles(browser, await startLesson(browser, 'Food'), 'there&lt;');
	expect(await today()).toContain('step 1 of 5');
	expect((await begin()).location).toBe(lesson);
	await browser.post(`${lesson}?/send`, { text: 'Hola' });
	expect(await today()).toContain('You are in the middle of this');
	expect((await browser.get('/path')).html).toContain('Go on talking');
	await vi.waitFor(async () => {
		await browser.post(`${lesson}?/finish`, {});
		const { html } = await browser.get(lesson);
		// It leads on to the next way of the unit.
		expect(html).toMatch(/action="\/practice\?\/start"[^]*value="first-words"[^]*Step 3: Practise<\/button>/);
		expect(html).toContain('Back to Talk');
	}, 20_000);
	const text = (await browser.post('/reading?/start', { unit: 'first-words' })).location ?? '';
	await settles(browser, text, 'El gato');
	expect(await today()).toMatch(/You are in the middle of this[^]*El gato/);
	expect((await browser.post(`${text}?/finish`, {})).html).toContain('One more');
	expect(await today()).not.toContain('El gato');
	// An idea helps with the unit too. What they ask for themselves does not.
	for (const [asked, unit] of [[{ idea: 'A lost key' }, 'first-words'], [{ about: 'Cats' }, '']] as const) {
		const other = (await browser.post('/reading?/start', asked)).location ?? '';
		await settles(browser, other, 'El gato');
		const { html } = await browser.post(`${other}?/finish`, {});
		expect(html).toMatch(new RegExp(`name="unit" value="${unit}"[^>]*>\\s*<input type="hidden" name="about"`));
	}

	expect((await act('know', 'first-words')).status).toBe(200);
	expect(await today()).toContain('About me');
	expect(await act('start', 'at-the-cafe')).toMatchObject({ status: 303, location: '/today' });
	expect(await today()).toContain('At the café');
	expect((await act('skip', 'at-the-cafe')).html).toContain('Left out');
	expect(await today()).toContain('A first conversation');
	// Taking that back leaves them where they are.
	expect((await act('undo', 'at-the-cafe')).html).not.toContain('Left out');
	expect(await today()).toContain('A first conversation');
	expect((await act('undo', 'no-such-unit')).status).toBe(400);
	expect((await act('start', 'no-such-unit')).status).toBe(400);
	expect((await browser.get('/path?level=C2')).html).toContain('Your own voice');
	// Any topic opens by its address, with what they did there and all that can be begun.
	const { html: stop } = await browser.get('/path?level=A1&stop=first-words');
	for (const place of [text, lesson]) expect(stop.split(`href="${place}"`), place).toHaveLength(2);
	for (const way of ['learn', 'lessons', 'practice', 'listening', 'reading'])
		expect(stop).toContain(`action="/${way}?/start"`);
	expect(stop).toContain('Go on from here');
	expect((await browser.get('/path?level=x')).html).toContain('A first conversation');

	expect((await browser.post('/settings/path', { follow: 'maybe' })).status).toBe(400);
	expect((await browser.post('/settings/path', { follow: 'off' })).status).toBe(200);
	expect(await today()).not.toContain('A first conversation');
	// What was done is there without the path too.
	const { html: progress } = await browser.get('/progress');
	expect(progress).toMatch(/Last 7 days[^]*2 messages[^]*3 texts read/);
	expect(progress).toMatch(/href="\/path\?level=A1"/);
	// There is no more than that yet.
	expect((await browser.get('/progress?since=start')).html).toContain('Last 7 days');
	expect((await browser.get('/path')).html).toContain('The path is off.');
	expect((await browser.post('/path?level=B1&/follow', { follow: 'on' })).html).toContain('People and their stories');
	expect((await browser.post('/path?/follow', { follow: 'off' })).html).toContain('The path is off.');
	await act('start', 'clothes');
	expect(await today()).toContain('Buying clothes');

	// A whole chapter at once, and back again.
	expect((await act('knowAll', 'numbers')).html).toContain('6 of 6');
	expect((await act('undoAll', 'numbers')).html).not.toContain('6 of 6');
	const next = (level: string) => browser.post('/path?/next', { level });
	await next('A2');
	expect(await today()).toContain('Buying clothes');
	for (const { units } of chaptersOf('A1')) await act('knowAll', units[0]!.id);
	expect(await today()).toContain('Go on to A2');
	expect(await next('A2')).toMatchObject({ location: '/today' });
	// Pressed twice, it is still the next one.
	await next('A2');
	await next('B1');
	expect(await today()).toContain('Small talk');
}, 120_000);

it('shows a lesson whatever the teacher writes', async () => {
	const browser = await setUp();
	await settles(browser, await startLesson(browser, '[deep]'), '>> deep');
	const lesson = await startLesson(browser, '[layout]');
	await settles(browser, lesson, 'queremos</strong></td>');
	const { html } = await browser.get(lesson);
	expect(html).toMatch(/<th[^>]*>Person<\/th>/);
	expect(html).toContain('Quiero un café.</strong>');
});

it('hides a lesson from everybody else', async () => {
	const lesson = await startLesson(await setUp());
	const stranger = await setUp();
	for (const path of [lesson, `${lesson}/events`, '/lessons/nothing'])
		expect((await stranger.get(path)).status).toBe(404);
	for (const action of ['send', 'retry', 'finish'])
		expect((await stranger.post(`${lesson}?/${action}`, { text: 'Hola' })).status).toBe(404);
});

it('changes the password, keeping this device signed in and no other', async () => {
	const { browser, username } = await signUp();
	const phone = new Browser();
	expect((await phone.post('/login', { username, password: PASSWORD })).status).toBe(303);

	const wrong = await browser.post('/settings/password', { current: 'wrong', next: 'new-password' });
	expect(wrong.status).toBe(400);
	const right = await browser.post('/settings/password', { current: PASSWORD, next: 'new-password' });
	expect(right.status).toBe(200);

	expect((await browser.get('/settings/password')).status).toBe(200);
	expect((await phone.get('/settings/password')).status).toBe(303);
});

it('makes the old cookie useless after signing out', async () => {
	const { browser } = await signUp();
	const thief = new Browser();
	thief.cookie = browser.cookie;
	expect(await browser.post('/settings?/logout', {})).toMatchObject({ status: 303, location: '/' });
	expect(await thief.get('/settings')).toMatchObject({ status: 303, location: '/login' });
});

it('stops password guessing after ten tries', async () => {
	const { username } = await signUp();
	const thief = new Browser();
	for (let i = 0; i < 10; i++)
		expect((await thief.post('/login', { username, password: 'wrong' })).status).toBe(400);
	expect((await thief.post('/login', { username, password: PASSWORD })).status).toBe(429);
});

it('answers malformed and foreign requests with a client error', async () => {
	const { browser } = await signUp();
	const nul = { username: 'a\0b', password: PASSWORD };
	expect((await new Browser().post('/login', nul)).status).toBe(400);
	const garbage = { 'content-type': 'multipart/form-data; boundary=x' };
	expect((await new Browser().post('/login', {}, garbage)).status).toBe(400);
	const foreign = { origin: 'https://evil.example' };
	expect((await browser.post('/settings/you', { name: 'X' }, foreign)).status).toBe(403);
});

it('sends security headers', async () => {
	const { headers } = await new Browser().get('/login');
	expect(headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
	expect(headers.get('x-content-type-options')).toBe('nosniff');
	expect(headers.get('cache-control')).toBe('no-store');
});

it('links to what was looked up, until that is switched off', async () => {
	const browser = await setUp();
	const lesson = await startLesson(browser, 'Who won? [search]');
	await settles(browser, lesson, 'es.example.org</a>');
	const { html } = await browser.get(lesson);
	expect(html).toContain('href="https://www.example.com/won?a=1&amp;b=2" target="_blank" rel="noopener noreferrer"');
	expect(html).not.toMatch(/javascript:|plain\.example|Who won<\/b>/);

	const box = /<input[^>]*name="web"[^>]*>/;
	const isOn = async () => /checked/.test(box.exec((await browser.get('/settings/claude')).html)?.[0] ?? '');
	expect(await isOn()).toBe(true);
	await browser.post('/settings/claude?/web', {});
	expect(await isOn()).toBe(false);
	// Has nothing to do with the models.
	await browser.post('/settings/claude?/models', { teacher: 'opus', helper: 'opus' });
	expect(await isOn()).toBe(false);
	await browser.post('/settings/claude?/web', { web: 'on' });
	expect(await isOn()).toBe(true);
});

it('takes one message at a time, and only so many in an hour', async () => {
	const browser = await setUp();
	await browser.post('/settings/claude?/models', { teacher: 'slow', helper: 'slow' });
	const lesson = await startLesson(browser);
	expect((await browser.post(`${lesson}?/send`, { text: 'Hola' })).status).toBe(409);
	let status = 200;
	for (let i = 0; i < 125 && status === 200; i++)
		({ status } = await browser.post(`${lesson}?/retry`, {}));
	expect(status).toBe(429);
	expect((await browser.post('/lessons?/start', { about: 'Hola' })).status).toBe(429);
}, 90_000);

// Keep this test last: it stops the server.
const REVIEW = '/words/review';
const valueOf = (html: string, name: string) =>
	new RegExp(`name="${name}"[^>]*value="([^"]*)"`).exec(html)?.[1] ?? '';

it('teaches words to a browser without JavaScript', async () => {
	const browser = await setUp();
	expect((await browser.get('/words')).html).toContain('No words yet');
	expect((await browser.post('/words/new?/start', { about: 'x'.repeat(301), count: '2' })).status).toBe(400);
	expect((await browser.post('/words/new?/start', { about: 'food', count: '51' })).status).toBe(400);
	expect((await browser.post('/words/new?/start', { about: 'food', count: '3' })).status).toBe(303);
	await settles(browser, '/words/new', 'Discard all');
	// They wait there, and no others are asked for.
	const waiting = (await browser.get('/words')).html;
	expect(waiting).toMatch(/3 about food\. Pick the ones to learn\.[^]*href="\/words\/new"[^>]*>Pick words/);
	expect(waiting).not.toContain('No words yet');
	const proposal = valueOf((await browser.get('/words/new')).html, 'proposal');
	expect((await browser.post('/words/new?/accept', { word0: 'learn' })).status).toBe(409);
	const accepted = await browser.post('/words/new?/accept', {
		proposal,
		word0: 'learn',
		word1: 'know',
		word2: 'skip'
	});
	expect(accepted).toMatchObject({ status: 303, location: REVIEW });

	// So many and no more, counted from where they are.
	const SITTING = `${REVIEW}?until=20`;
	expect(await browser.get(REVIEW)).toMatchObject({ status: 303, location: SITTING });
	const { html } = await browser.get(SITTING);
	expect(html).toContain('la palabra1');
	expect(html).toContain('>1 of 1<');
	// The script has the answer ready, but the page does not show it.
	expect(html.replace(/<script.*?<\/script>/gs, '')).not.toContain('meaning of la palabra1');
	const answer = /href="([^"]*answer=[^"]*)"/.exec(html)?.[1] ?? '';
	const back = await browser.get(REVIEW + answer.replaceAll('&amp;', '&'));
	expect(back.html).toContain('meaning of la palabra1');
	const fields = { card: valueOf(back.html, 'card'), reps: valueOf(back.html, 'reps') };
	expect((await browser.post(`${SITTING}&/answer`, { ...fields, rating: '5' })).status).toBe(400);
	expect(await browser.post(`${SITTING}&/answer`, { ...fields, rating: '4' })).toMatchObject({
		status: 303,
		location: SITTING
	});
	expect((await browser.get(REVIEW)).html).toMatch(/Done\.( The next ones come|<)/);
	const undone = await browser.post(`${REVIEW}?/undo`, {});
	expect(undone.location).toBe(`${REVIEW}?card=${fields.card}`);

	expect((await browser.post('/words/own', { own: ' ' })).status).toBe(400);
	const own = await browser.post('/words/own', { own: 'manzanas\nxyzzy = something' });
	expect(own.status).toBe(303);
	await settles(browser, '/words', 'la manzana');
	const list = (await browser.get('/words?q=MANZANA')).html;
	expect(list).toContain('la manzana');
	expect(list).not.toContain('la palabra1');
	const id = /href="\/words\/([0-9a-f-]{36})"/.exec(list)?.[1] ?? '';
	expect((await browser.get(`/words/${id}`)).html).toContain('meaning of la manzana');
	const text = { term: 'la palabra1', meaning: 'x', kind: 'noun' };
	expect((await browser.post(`/words/${id}?/save`, { ...text, term: '!!!' })).status).toBe(400);
	expect((await browser.post('/words/abc?/save', text)).status).toBeLessThan(500);
	expect((await browser.post(`/words/${id}?/save`, text)).status).toBe(409);
	expect((await browser.post(`/words/${id}?/save`, { ...text, term: 'la pera' })).status).toBe(200);
	expect((await browser.get('/words')).html).toContain('la pera');

	const stranger = await setUp();
	expect((await stranger.get(`/words/${id}`)).status).toBe(404);
	expect((await browser.post(`/words/${id}?/delete`, {})).location).toBe('/words');
	expect((await browser.get(`/words/${id}`)).status).toBe(404);
	expect((await browser.get('/words/new-ish')).status).toBe(404);
});

it('moves words to Anki and back', async () => {
	const browser = await setUp();
	expect(await browser.post('/words/anki/export', {})).toMatchObject({
		status: 303,
		location: '/words/anki?nothing'
	});
	await browser.post('/words/new?/start', { about: 'food', count: '2' });
	await settles(browser, '/words/new', 'Discard all');
	const proposal = valueOf((await browser.get('/words/new')).html, 'proposal');
	await browser.post('/words/new?/accept', { proposal, word0: 'learn', word1: 'learn' });
	const file = await browser.download('/words/anki/export', {
		which: 'changed',
		deck: 'My::"deck"',
		progress: 'on'
	});
	expect((await browser.get('/words/anki')).html).toContain('My › deck');

	const other = await setUp();
	const upload = (file: Blob) => other.upload('/words/anki?/upload', { file });
	expect((await upload(new Blob(['no']))).html).toContain('not a deck from Anki');
	expect((await upload(new Blob([]))).status).toBe(400);
	expect((await upload(file)).status).toBe(200);
	const { html } = await other.get('/words/anki');
	expect(html).toContain('Add words');
	const mapping = { term0: '0', meaning0: '1', example0: '2', exampleMeaning0: '3', note0: '-1' };
	const refused = await other.post('/words/anki?/import', { ...mapping, term0: '-1', deck: 'My::deck' });
	expect(refused.status).toBe(400);
	const done = await other.post('/words/anki?/import', { ...mapping, deck: 'My::deck', progress: 'on' });
	expect(done.location).toBe('/words/anki?added=2&merged=0&skipped=0');
	expect((await other.get('/words')).html).toContain('la palabra2');
});

it('takes big files only where they belong', async () => {
	const browser = await setUp();
	const big = new Blob(['x'.repeat(600 * 1024)]);
	expect((await browser.upload('/words/anki?/upload', { file: big })).status).toBe(400);
	expect((await browser.upload('/settings/you', { name: big })).status).toBe(413);
	expect((await browser.upload('/words/own', { own: big })).status).toBe(413);
	expect((await browser.upload('/reading/own', { file: big })).status).toBe(303);
	expect((await browser.upload('/reading?/start', { about: big })).status).toBe(413);
	const huge = new Blob([new Uint8Array(51 * 1024 * 1024)]);
	expect((await browser.upload('/reading/own', { file: huge })).status).toBe(413);
	expect((await new Browser().upload('/reading/own', { file: big })).location).toBe('/login');
	expect((await browser.upload('/words/anki?/import', { deck: big })).status).toBe(413);
	// A plain form is slow to take apart, and strangers have nothing long to send.
	expect((await browser.post('/words/anki?/upload', { a: 'x'.repeat(200 * 1024) })).status).toBe(413);
	expect((await new Browser().post('/login', { a: 'x'.repeat(40 * 1024) })).status).toBe(413);
});

it('saves words from a lesson and answers on the side', async () => {
	const browser = await setUp();
	const lesson = await startLesson(browser);
	await settles(browser, lesson, 'there&lt;');
	const { html } = await browser.get(lesson);
	const messages = [...html.matchAll(/data-message="([^"]+)"/g)].map(([, id = '']) => id);
	const message = messages.at(-1) ?? '';
	expect((await browser.post(`${lesson}?/save`, { message, term: 'Hola' })).status).toBe(200);
	expect((await browser.post(`${lesson}?/save`, { message, term: ' ' })).status).toBe(400);
	expect((await browser.get(lesson)).html).toContain('saved');
	// It comes back by itself, and gets its meaning on the way there.
	expect((await browser.get('/today')).html).toContain('Learn 1 new word');
	await settles(browser, `${REVIEW}?until=20`, 'Hola');
	await settles(browser, '/words', 'meaning of Hola');

	expect((await browser.post(`${lesson}?/ask`, { message, question: '' })).status).toBe(400);
	expect((await browser.post(`${lesson}?/ask`, { message: 'x', question: 'why?' })).status).toBe(400);
	expect((await browser.post(`${lesson}?/ask`, { message, question: 'why?' })).status).toBe(200);
	await settles(browser, lesson, 'is feminine');

	const stranger = await setUp();
	for (const action of ['save', 'ask', 'saveAll', 'removeAside'])
		expect((await stranger.post(`${lesson}?/${action}`, { message })).status).toBe(404);
});

it('picks something to read without JavaScript, and says how long and how hard', async () => {
	const browser = await setUp();
	await settles(browser, '/reading', 'A cat at the market');
	const { html } = await browser.get('/reading');
	for (const name of ['Stories', 'Good to know', 'Letters and messages', 'Bring your own text', 'Name a topic'])
		expect(html).toContain(name);
	const asked = '/reading/new?idea=A%20cat%20at%20the%20market';
	expect((await browser.get(asked)).html).toMatch(/Stories[^]*A cat at the market[^]*Short[^]*40 words[^]*few new words/);
	const sheet = { idea: 'A cat at the market', kind: 'story', drawing: 'cat', length: 'short', ease: 'easier', remember: 'yes' };
	const text = (await browser.post(`${asked}&/start`, sheet)).location ?? '';
	expect(text).toMatch(/^\/reading\/[0-9a-f-]{36}$/);
	await settles(browser, text, 'El gato');
	// It has left the shelves, and how long and how hard it was counts for the next ones.
	const gone = (await browser.get(asked)).html;
	expect(gone).toMatch(/Name a topic[^]*value="A cat at the market"/);
	expect(gone).not.toContain('name="idea"');
	// Ours can be taken as long as somebody looks at them, also once there are others.
	expect((await browser.get('/reading/new?idea=Lost%20in%20town')).status).toBe(200);
	expect((await browser.get('/reading/new')).html).toMatch(/value="short" checked[^]*value="easier" checked/);
	expect((await browser.post('/settings/reading', { length: 'long', ease: 'huge' })).status).toBe(400);
	expect((await browser.post('/settings/reading', { length: 'long', ease: 'usual' })).status).toBe(200);
	expect((await browser.get('/reading/new')).html).toMatch(/value="long" checked[^]*value="usual" checked/);

	const unnamed = await browser.post('/reading/new?/start', { of: 'topic', about: ' ' });
	expect(unnamed).toMatchObject({ status: 400 });
	expect(unnamed.html).toContain('Name a topic.');
	expect((await browser.get('/reading/new?unit=first-words')).html).toMatch(/First words[^]*name="unit" value="first-words"/);
	const shelf = async () => (await browser.get('/reading')).html.split('Good to know')[0];
	const before = await shelf();
	expect((await browser.post('/reading?/other', { kind: 'story' })).status).toBe(200);
	expect(await shelf()).not.toBe(before);
	expect((await browser.post('/reading?/other', { kind: 'poem' })).status).toBe(400);
	expect((await browser.get('/reading/events?of=poem')).status).toBe(404);
});

it('reads a text without JavaScript', async () => {
	const browser = await setUp();
	expect((await browser.get('/reading')).html).toContain('First words');
	// In the first topics every word of a text is explained at once.
	await browser.post('/settings/path', { follow: 'off' });
	expect((await browser.post('/reading?/start', { about: 'x'.repeat(301) })).status).toBe(400);
	const written = await browser.post('/reading?/start', { about: 'cats', length: 'short' });
	expect(written.status).toBe(303);
	const text = written.location ?? '';
	await settles(browser, text, 'Words on this page');
	expect((await browser.get('/reading')).html).toMatch(/Go on reading[^]*El gato[^]*Story · 1 min/);
	// Nothing is explained before somebody asks for it.
	expect((await browser.get(text)).html).not.toContain('darse cuenta');
	expect((await browser.post(`${text}?/words`, { page: '1' })).status).toBe(200);
	await settles(browser, text, 'darse cuenta');
	expect((await browser.get(text)).html).not.toContain('?/words');
	const save = { page: '1', start: '3', term: 'el gato', meaning: 'cat' };
	expect((await browser.post(`${text}?/save`, save)).status).toBe(200);
	expect((await browser.get(text)).html).toContain('>New<');
	const isMarked = async () => /class="word[^"]* learning[^>]*>gato</.test((await browser.get(text)).html);
	expect(await isMarked()).toBe(true);
	await browser.post(`${text}?/marks`, { marks: 'off' });
	expect(await isMarked()).toBe(false);
	await browser.post(`${text}?/marks`, { marks: 'on' });
	expect(await isMarked()).toBe(true);
	expect((await browser.get('/words')).html).toContain('el gato');

	// The word knows the sentence it is from, and the way back.
	const word = /href="(\/words\/[0-9a-f-]{36})"/.exec((await browser.get(text)).html)?.[1] ?? '';
	await settles(browser, word, 'The text it is from');
	expect((await browser.get(word)).html).toContain(`href="${text}"`);

	const ask = (fields: object) => browser.post(`${text}?/note`, { page: '1', ...fields });
	expect((await ask({ quote: 'perro', kind: 'explain' })).html).toContain('It is not on this page.');
	expect((await ask({ quote: '', kind: 'explain' })).status).toBe(400);
	expect((await ask({ quote: 'gato', kind: 'question' })).status).toBe(400);
	expect((await ask({ quote: 'el GATO', kind: 'rephrase' })).status).toBe(200);
	await settles(browser, text, 'mira bien');
	expect((await browser.post(`${text}?/save`, { ...save, term: ' ' })).html).toContain('Enter a word');
	// Of two at once, one is told to wait.
	const both = await Promise.all([1, 2].map(() => ask({ quote: 'gato', kind: 'examples' })));
	expect(both.map(({ status }) => status).sort()).toEqual([200, 409]);
	const look = await browser.post(`${text}?/look`, { page: '1', start: '0', quote: 'El' });
	expect(look.status).toBe(200);
	expect((await browser.post(`${text}?/look`, { page: '1', start: '0', quote: 'no' })).status).toBe(400);
	for (const page of ['1.5', '0', '-3', 'x', '1e99', '1'])
		expect((await browser.get(`${text}?page=${page}`)).status).toBe(200);

	const stranger = await setUp();
	expect((await stranger.get(text)).status).toBe(404);
	expect((await stranger.get(`${text}/events?of=1`)).status).toBe(404);
	for (const action of ['save', 'note', 'look', 'words', 'marks', 'easier', 'again', 'removeNote', 'noteAgain'])
		expect((await stranger.post(`${text}?/${action}`, save)).status).toBe(404);
	// A story only goes on for whom it was written.
	const next = async (who: Browser, after: string) => {
		const { location = '' } = await who.post('/reading?/start', { kind: 'story', length: 'short', after });
		await settles(who, location ?? '', 'Pide');
		return (await who.get(location ?? '')).html;
	};
	const id = text.split('/').at(-1)?.split('?')[0] ?? '';
	expect(await next(browser, id)).toContain('the story so far');
	for (const after of [id, 'nothing']) expect(await next(stranger, after)).not.toContain('the story so far');
	await stranger.post(`${text}?/delete`, {});
	expect((await browser.get(text)).status).toBe(200);
	expect((await browser.post(`${text}?/delete`, {})).location).toBe('/reading');
	expect((await browser.get(text)).status).toBe(404);
	expect((await browser.get('/words')).html).toContain('el gato');
});

it('imports texts', async () => {
	const browser = await setUp();
	expect((await browser.post('/reading/own', { text: ' ' })).status).toBe(400);
	const pasted = await browser.post('/reading/own', { text: 'El gato\n\nMira la luna.' });
	expect((await browser.get(pasted.location ?? '')).html).toContain('luna');
	const file = new Blob(['Una carta\n\nQuerida Ana: <script>alert(1)</script>']);
	const opened = await browser.upload('/reading/own', { file }, 'carta.txt');
	const { html } = await browser.get(opened.location ?? '');
	expect(html).toContain('Una carta');
	expect(html).not.toContain('<script>alert');
	// Nothing in the network of the server is ever asked.
	let isAsked = false;
	const inside = createServer(() => (isAsked = true)).listen(0, '127.0.0.1');
	await once(inside, 'listening');
	const { port } = inside.address() as AddressInfo;
	for (const link of [`http://127.0.0.1:${port}/`, `http://localhost:${port}/`, 'http://127.0.0.1/', 'http://[::1]/'])
		expect(await browser.post('/reading/own', { text: link })).toMatchObject({
			status: 400,
			html: expect.stringContaining('This link does not lead to a page on the web')
		});
	expect(isAsked).toBe(false);
	inside.close();
	// The text of a page that could not be opened, copied by hand.
	const copy = await browser.post('/reading/own', { from: 'https://www.example.com/gato', text: 'El gato\n\nDuerme.' });
	const { html: byHand } = await browser.get(copy.location ?? '');
	expect(byHand).toContain('href="https://www.example.com/gato"');
	expect(byHand).toContain('Make it easier');

	const long = `${'Nuestro gato es gris. '.repeat(120)}\n\nEl constructor llegó tarde.`;
	const paged = (await browser.post('/reading/own', { text: long })).location ?? '';
	expect(await browser.get(paged)).toMatchObject({ status: 303, location: `${paged}?page=1` });
	expect((await browser.get(`${paged}?page=2`)).html).toContain('2 of 2');
	expect(await browser.get(paged)).toMatchObject({ location: `${paged}?page=2` });
	await browser.post(`${paged}?/note`, { page: '1', quote: 'es', kind: 'question', question: '[debug]' });
	await settles(browser, `${paged}?page=1`, 'Nuestro gato >>es&lt;&lt; gris');
	expect((await browser.get(`${paged}?page=2`)).html).not.toContain('native code');

	const photo = new Blob([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1')]);
	const copied = await browser.upload('/reading/own', { file: photo }, 'photo.png');
	await settles(browser, copied.location ?? '', 'Una foto');
});

it('saves how to review', async () => {
	const browser = await setUp();
	const save = async (fields: Record<string, string>) =>
		(await browser.post('/settings/words?/review', fields)).status;
	const good = { newPerDay: '5', reviewsPerDay: '100', retention: '85' };
	expect(await save(good)).toBe(200);
	expect(await save({ ...good, newPerDay: '-1' })).toBe(400);
	expect(await save({ ...good, retention: '100' })).toBe(400);
	expect(await save({ ...good, reviewsPerDay: '' })).toBe(400);
	expect((await browser.post('/settings/words?/design', { design: 'orbit' })).status).toBe(200);
	expect((await browser.post('/settings/words?/design', { design: '../x' })).status).toBe(400);
	const ask = async (direction: string) =>
		(await browser.post('/settings/words?/direction', { direction })).status;
	expect(await ask('produce')).toBe(200);
	expect(await ask('sideways')).toBe(400);
	const { html } = await browser.get('/settings/words');
	expect(html).toMatch(/value="produce" checked/);
	expect(html).toContain('value="85"');
	expect(html).toContain('value="orbit" aria-pressed="true"');
});

it('reads aloud, for those who are signed in', async () => {
	const browser = await setUp();
	const hello = '/voice/es/woman?text=%C2%A1Hola!';
	const { status, headers, html } = await browser.get(hello);
	expect(status).toBe(200);
	expect(html).toContain('woman: ¡Hola!');
	expect(headers.get('content-type')).toBe('audio/mpeg');
	expect(headers.get('x-content-type-options')).toBe('nosniff');
	expect(headers.get('cache-control')).toMatch(/^private, max-age=\d{7}, immutable$/);
	const part = await browser.get(hello, { range: 'bytes=0-1' });
	expect(part).toMatchObject({ status: 206, html: 'ID' });
	expect(part.headers.get('content-range')).toMatch(/^bytes 0-1\/\d+$/);
	expect(voice.heard).toHaveLength(1);

	const long = encodeURIComponent('Hola. '.repeat(200));
	for (const query of ['', '?text=', '?text=%F0%9F%91%8D', `?text=${long}`])
		expect((await browser.get(`/voice/es/woman${query}`)).status).toBe(400);
	for (const path of ['/voice/es/robot?text=a', '/voice/xx/woman?text=a', '/voice/es?text=a'])
		expect((await browser.get(path)).status).toBe(404);
	voice.status = 500;
	const failed = await browser.get('/voice/es/woman?text=Adi%C3%B3s');
	expect(failed.status).toBe(503);
	expect(failed.headers.get('cache-control')).toBe('no-store');
	voice.status = 200;
	expect((await browser.get('/settings')).headers.get('content-security-policy')).toContain("media-src 'self'");
});

it('reads with a key of somebody’s own, which nobody ever sees again', async () => {
	const [ola, jan] = [await setUp(), await setUp()];
	const settings = '/settings/listening';
	const seen: string[] = [];
	/** Everything that comes back, with its headers. */
	const keep = <Answer extends { html: string; headers: Headers }>(answer: Answer) => {
		seen.push(answer.html, JSON.stringify([...answer.headers]));
		return answer;
	};
	const connect = async (key: string) => keep(await ola.post(`${settings}?/connect`, { key }));

	expect((await connect('')).html).toContain('Paste a key.');
	for (const [key, message] of [
		['no key', 'does not know this key'],
		['sk_test_unknown_key', 'does not know this key'],
		['sk_test_no_voices__', 'lacks the permission “Voices”']
	] as const) {
		const { status, html } = await connect(key);
		expect(status).toBe(400);
		expect(html).toContain(message);
		expect(html).not.toContain(key);
	}
	expect((await connect(` ${GOOD_KEY} `)).status).toBe(200);
	const { html } = keep(await ola.get(settings));
	for (const text of ['Lucía', 'Pablo', '8,200 of 10,000 credits left', 'value="2"', '$0.00', 'Connected</span>']) expect(html).toContain(text);
	for (const page of [`${settings}/__data.json`, '/settings', '/today/__data.json']) keep(await ola.get(page));

	const hello = '/voice/es/woman?text=Una+voz+natural';
	expect((await ola.get(hello, { 'sec-fetch-site': 'cross-site' })).html).toContain('woman: Una voz');
	// Whoever only wants to know when its words are said does not buy it.
	expect((await ola.get(hello, { 'sec-fetch-site': 'same-origin', 'x-kept': 'only' })).html).toContain('woman: Una voz');
	const spoken = keep(await ola.get(hello, { 'sec-fetch-site': 'same-origin' }));
	expect(spoken.html).toContain('Lucia: Una voz natural');
	expect(spoken.headers.get('x-words')).toBe('0.00 0.40 0.80');
	expect(spoken.headers.get('cache-control')).toContain('immutable');
	expect((await ola.get(hello, { range: 'bytes=0-1' })).status).toBe(206);
	expect(natural.said).toHaveLength(1);
	expect((await jan.get(hello)).html).toContain('woman: Una voz');
	expect((await jan.get(settings)).html).not.toContain('Lucía');
	expect((await ola.get(`${hello}&as=..%2Fx`)).status).toBe(400);

	const good = { quality: 'cheap', woman: 'Marta0000000000', man: '', 'other-woman': '', 'other-man': '' };
	const save = (more = {}) => ola.post(`${settings}?/voices`, { ...good, ...more });
	const limit = async (dollars: string) => (await ola.post(`${settings}?/limit`, { limit: dollars })).status;
	expect((await save()).status).toBe(200);
	expect(await limit('5')).toBe(200);
	for (const wrong of [{ quality: 'x' }, { woman: 'Nobody00000000' }]) expect((await save(wrong)).status).toBe(400);
	for (const wrong of ['0', '', '1.5', '1e9']) expect(await limit(wrong)).toBe(400);
	// Neither of the two forms changes what is in the other one.
	const chosen = keep(await ola.get(settings)).html;
	expect(chosen).toMatch(/value="cheap" checked/);
	expect(chosen).toContain('value="5"');
	expect((await jan.post(`${settings}?/voices`, good)).status).toBe(200);
	expect((await jan.get(settings)).html).not.toContain('Marta');
	const ours = { 'sec-fetch-site': 'same-origin' };
	// Without a word from the browser about where it was asked, the address has to be from a page of theirs.
	expect((await ola.get(`${hello}&v=abcdefgh.${'x'.repeat(22)}`)).html).toContain('woman: Una voz');
	const tag = /tag:\s*"([^"]+)"/.exec((await ola.get('/today')).html)?.[1] ?? '';
	expect((await jan.get(`${hello}&v=${tag}`)).html).toContain('woman: Una voz');
	expect(natural.said).toHaveLength(1);
	expect((await ola.get(`${hello}&v=${tag}`)).html).toContain('Marta: Una voz');
	expect((await ola.get('/voice/es/man?text=Una+voz+natural', ours)).html).toContain('man: Una voz');
	expect((await ola.get(`${hello}&tone=a+little+sad&at=8`, ours)).html).toContain('Marta: Una voz [a little sad] natural');
	expect((await jan.get(`${hello}&tone=sad`)).html).toContain('woman: Una voz natural');
	for (const wrong of ['tone=', 'tone=Sad', 'tone=sad%5D+Hola+%5Bsad', 'tone=one+two+three+four', 'tone=sad&at=-1', 'tone=sad&at=99'])
		expect((await ola.get(`${hello}&${wrong}`, ours)).status).toBe(400);

	expect((await jan.post(`${settings}?/remove`, {})).status).toBe(200);
	expect((await ola.get(settings)).html).toContain('Marta');
	expect((await ola.post(`${settings}?/remove`, {})).status).toBe(200);
	expect((await ola.get(settings)).html).toContain('>Connect<');
	expect((await ola.get(hello)).html).toContain('woman: Una voz');
	expect(seen.join('\n')).not.toContain(GOOD_KEY);

	// A recording is bought line by line, and only by a page of ours.
	await connect(GOOD_KEY);
	natural.said.length = 0;
	const clip = (await ola.post('/listening?/start', { about: 'a table' })).location ?? '';
	expect(clip).toMatch(/^\/listening\/.+/);
	await expect.poll(async () => (await ola.get(`${clip}/sound/1`, { 'sec-fetch-site': 'cross-site' })).status, { timeout: 10_000 }).toBe(200);
	expect(natural.said).toEqual([]);
	const bought = await ola.get(`${clip}/sound/1`);
	expect(bought.html).toMatch(/Marta|Pablo|Lucia|Adam/);
	expect(bought.headers.get('cache-control')).toBe('private, no-cache');
	expect(natural.said).toHaveLength(1);
});

it('adds a voice of the library that they have heard, and says which ones have an accent', async () => {
	const ola = await setUp();
	const [settings, add] = ['/settings/listening', '/settings/listening/add/other-woman'];
	const carmen = '/voice/library/Carmen0000000000';
	expect((await ola.get(add)).location).toBe(`${settings}#voices`);
	await ola.post(`${settings}?/connect`, { key: GOOD_KEY });
	const before = (await ola.get(settings)).html;
	// There is a woman and a man in the account, and for the others nobody.
	expect(before.match(/href="\/settings\/listening\/add\/[\w-]+"/g)).toEqual([
		...['other-woman', 'other-man'].map((role) => `href="/settings/listening/add/${role}"`)
	]);
	expect(before).toMatch(/Rachel \(accent\)/);
	expect(before).not.toMatch(/Lucía \(accent\)/);

	expect((await ola.get(carmen)).status).toBe(404);
	const { html, status } = await ola.get(add);
	expect(status).toBe(200);
	expect(html).toContain('Add a Spanish voice');
	expect(html.match(/name="voice"/g)).toHaveLength(6);
	// Neither where the samples are nor who has made the voices is any of the browser's business.
	expect(html).not.toMatch(/samples\/|ownerCarmen/);
	const sample = await ola.get(carmen);
	expect(sample.html).toContain('sample of Carmen');
	expect(sample.headers.get('content-type')).toBe('audio/mpeg');
	expect((await ola.get('/voice/library/Olga0000000000')).status).toBe(503);
	expect((await ola.get('/settings/listening/add/nobody')).status).toBe(404);
	expect(natural.leaked).toEqual([]);
	expect(natural.added).toEqual([]);

	expect((await ola.post(add, { voice: 'Nobody00000000' })).html).toContain('no longer there');
	expect((await ola.post(add, { voice: 'Carmen0000000000' })).location).toBe(`${settings}#voices`);
	expect(natural.added).toHaveLength(1);
	expect((await ola.get(settings)).html).toMatch(/<option value="Carmen0000000000" selected[^>]*>Carmen</);

	const jan = await setUp();
	await jan.post(`${settings}?/connect`, { key: 'sk_test_no_adding__' });
	await jan.get(add);
	expect((await jan.post(add, { voice: 'Elena0000000000' })).html).toContain('may not add voices');
	expect(natural.added).toHaveLength(1);
});

it('has a lesson in which one talks', async () => {
	const browser = await setUp();
	const quiet = new Blob([recordingOf(1, 0)]);
	const recording = new Blob([recordingOf(30)]);
	const say = async (
		take: string,
		lesson: string,
		{ wav = recording, cookie = browser.cookie, origin = ORIGIN, more = {} } = {}
	) => {
		const body = new FormData();
		for (const [name, value] of Object.entries(more)) body.set(name, String(value));
		body.set('take', take);
		body.set('lesson', lesson);
		body.set('recording', wav, 'take.wav');
		const response = await fetch(`${ORIGIN}/say`, { method: 'POST', body, headers: { origin, cookie } });
		return { status: response.status, ...(await response.json().catch(() => ({}))) };
	};
	const take = (last: number) => `01a29ee7-6456-7a1f-ae02-a97d0eeb582${last}`;
	// Without a key, nothing speaks of it.
	expect((await browser.get('/settings/teacher')).html).not.toContain('name="aloud"');
	// The address says that they talk there.
	const begin = async (who: Browser, asked: Record<string, string>) => {
		const { location = '' } = await who.post('/lessons?/start&aloud', asked);
		expect(location).toMatch(/^\/lessons\/[^?]+\?aloud$/);
		return location?.replace('?aloud', '') ?? '';
	};
	const path = await begin(browser, { about: 'Food' });
	const lesson = path.split('/').at(-1) ?? '';
	await settles(browser, path, 'Hola</strong>');
	expect(await say(take(0), lesson)).toMatchObject({ status: 422, problem: expect.stringContaining('key') });

	await browser.post('/settings/listening?/connect', { key: GOOD_KEY });
	// Now the switch on Talk decides how everything there begins, unless they can't talk.
	const speaks = async () => {
		const { html } = await browser.get('/lessons');
		const isOn = /value="speak" aria-pressed="true"/.test(html);
		expect(html.includes('/lessons?/start&amp;aloud')).toBe(isOn);
		expect(html.includes('?aloud">Go on talking')).toBe(isOn);
		return isOn;
	};
	expect(await speaks()).toBe(true);
	await browser.post('/lessons?/how', { how: 'write' });
	expect(await speaks()).toBe(false);
	await browser.post('/lessons?/how', { how: 'speak' });
	expect(await speaks()).toBe(true);
	await browser.post('/lessons?/quiet', {});
	expect(await speaks()).toBe(false);
	expect((await browser.get('/lessons')).html).toContain('This ends within the hour.');
	await browser.post('/lessons?/how', { how: 'speak' });
	expect(await speaks()).toBe(true);
	natural.transcript = 'son la una';
	natural.heard.length = 0;
	expect(await say(take(1), lesson, { wav: quiet })).toEqual({ status: 422, problem: 'Nothing was heard.', isFinal: true });
	expect((await say('nonsense', lesson)).status).toBe(400);
	expect((await say(take(1), lesson, { wav: new Blob(['no recording']) })).status).toBe(400);
	for (const gone of [take(1), 'nonsense', ''])
		expect(await say(take(1), gone)).toEqual({ status: 404, problem: 'This lesson is gone.', isFinal: true });
	// Another page cannot make them pay, whatever it sends.
	expect((await say(take(1), lesson, { origin: 'https://elsewhere.example' })).status).toBe(403);
	for (const type of ['audio/wav', 'application/json']) {
		const headers = { origin: 'https://elsewhere.example', cookie: browser.cookie, 'content-type': type };
		expect((await fetch(`${ORIGIN}/say`, { method: 'POST', body: '{}', headers })).status).toBe(400);
	}
	expect(natural.heard).toEqual([]);

	// The page can follow the answer at once.
	expect(await say(take(1), lesson)).toMatchObject({ status: 200, job: { kind: 'reply' } });
	await settles(browser, path, 'I said something else');
	// It has arrived, although their phone may not know that.
	expect(await say(take(1), lesson)).toEqual({ status: 200, job: null, text: 'son la una' });
	expect(natural.heard).toHaveLength(1);
	expect((await browser.get(path)).html).toMatch(/son.*es.*la una/s);

	// What was heard is not what was said, which also goes without JavaScript.
	expect((await browser.get(path)).html).toContain('I said something else');
	const [, message = ''] = /name="message" value="([^"]+)"[^>]*>\s*<textarea/.exec((await browser.get(path)).html) ?? [];
	expect((await browser.post(`${path}?/putRight`, { message, text: ' ' })).html).toContain('id="heard-error"');
	const old = await browser.post(`${path}?/putRight`, { message: take(9), text: 'es la una' });
	expect(old.status).toBe(409);
	expect(old.html).toContain('Only what you said last can be changed.');
	expect((await browser.post(`${path}?/putRight`, { message, text: 'es la una' })).status).toBe(200);
	await vi.waitFor(
		async () => {
			const { html } = await browser.get(path);
			expect(html).toContain('es la una');
			expect(html).toContain('>End the lesson<');
			expect(html).not.toContain('One hour.');
		},
		{ timeout: 20_000 }
	);

	// Nobody else can say anything in it.
	const other = await setUp();
	expect((await say(take(2), lesson, { cookie: other.cookie })).status).toBe(404);
	expect((await say(take(1), lesson, { cookie: other.cookie })).status).toBe(404);
	expect((await other.post(`${path}?/putRight`, { message, text: 'x' })).status).toBe(404);

	// They stop in the middle, are answered, and go on after all. That is still one message.
	const part = (part: number, transcript: string, more = {}) => {
		natural.transcript = transcript;
		return say(take(7), lesson, { more: { part, open: '', ...more } });
	};
	expect(await part(1, 'Yo quiero un')).toEqual({ status: 200, is: 'open', text: 'Yo quiero un' });
	expect(await part(2, 'Yo quiero un café.')).toMatchObject({ status: 200, job: { kind: 'reply' } });
	const whole = await part(3, 'y un poco de agua.', { before: 'Yo quiero un café' });
	expect(whole).toMatchObject({ status: 200, job: { kind: 'reply' }, text: 'Yo quiero un café y un poco de agua.' });
	await settles(browser, path, 'un poco de agua');
	expect((await browser.get(path)).html).not.toContain('Yo quiero un café.');
	// They cut in, and what they have not heard is not there any more.
	const upTo = (heard: string, transcript: string, last: number) => {
		natural.transcript = transcript;
		return say(take(last), lesson, { more: { heard } });
	};
	expect(await upTo('Hola', 'Mhm', 8)).toEqual({ status: 200, is: 'nothing', text: 'Mhm' });
	expect(await upTo('**Hola**', 'Espera, por favor.', 9)).toMatchObject({ status: 200, job: { kind: 'reply' } });
	await settles(browser, path, 'Espera');
	expect((await browser.get(path)).html).toContain('Hola</strong>…');
	for (const more of [{ part: 'x' }, { part: 0 }, { before: 'a'.repeat(5000) }])
		expect((await say(take(9), lesson, { more })).status).toBe(400);

	// Some more may come while one is being heard, but only so much, and none of the rest of the app waits for it.
	const listening = Promise.withResolvers<void>();
	natural.until = listening.promise;
	natural.heard.length = 0;
	const heard = [say(take(3), lesson), say(take(4), lesson), say(take(5), lesson)];
	// The third waits its turn at ElevenLabs.
	await vi.waitFor(() => expect(natural.heard).toHaveLength(2));
	const more = await say(take(6), lesson);
	expect(more).toEqual({ status: 429, problem: 'Something you said is still on its way.' });
	// The lesson goes while it is being heard.
	await browser.post(`${path}?/delete`, {});
	listening.resolve();
	for (const one of heard)
		expect(await one).toEqual({ status: 404, problem: 'This lesson is gone.', isFinal: true });
	natural.until = Promise.resolve();

	// What they have read is something to talk about, and only for themselves.
	const text = (await browser.post('/reading?/start', { unit: 'first-words' })).location ?? '';
	await settles(browser, text, 'El gato');
	const topic = `text:${text.split('/').at(-1)}`;
	const about = await begin(browser, { topic });
	expect(await begin(browser, { topic })).toBe(about);
	await settles(browser, about, 'there&lt;');
	const theirs = await begin(other, { topic });
	// For somebody else it is the lesson of their unit.
	expect(theirs).toBe((await other.post('/lessons?/start', { unit: 'first-words' })).location);

	// And so does the account.
	const again = Promise.withResolvers<void>();
	natural.until = again.promise;
	natural.heard.length = 0;
	const last = say(take(0), about.split('/').at(-1) ?? '');
	await vi.waitFor(() => expect(natural.heard).toHaveLength(1));
	expect((await browser.post('/settings/account', { password: PASSWORD })).status).toBe(303);
	again.resolve();
	natural.until = Promise.resolve();
	expect(await last).toEqual({ status: 401, problem: 'This account is gone.', isFinal: true });
}, 60_000);

it('holds corrections back until the end, for those who want it', async () => {
	const browser = await setUp();
	expect((await browser.post('/settings/teacher?/corrections', { writing: 'sometimes' })).status).toBe(400);
	const saved = await browser.post('/settings/teacher?/corrections', { writing: 'end' });
	expect(saved.html).toContain('Saved');
	expect(saved.html).toMatch(/value="end"[^>]*checked/);
	const path = await startLesson(browser, 'son la una');
	await settles(browser, path, '>End the lesson<');
	expect((await browser.get(path)).html).not.toContain('One hour.');
	// Nor is it told to a page that knows where to look.
	expect((await browser.get(`${path}/__data.json`)).html).not.toContain('One hour.');
	await browser.post(`${path}?/finish`, {});
	await settles(browser, path, 'To remember');
	// Once, in what they have written.
	const [lesson, mistakes] = (await browser.get(path)).html.split('What was wrong<');
	expect(lesson).not.toContain('One hour.');
	expect(mistakes).toMatch(/<del[^>]*>son<\/del>.*<ins[^>]*>es<\/ins>.*la una.*One hour\./s);
}, 60_000);

it('says once that the built-in voice reads instead', async () => {
	const browser = await setUp();
	await browser.post('/settings/listening?/connect', { key: 'sk_test_no_credits_' });
	expect((await browser.get('/today')).html).not.toContain('credits');
	const heard = await browser.get('/voice/es/woman?text=Sin+dinero', { 'sec-fetch-site': 'same-origin' });
	expect(heard.html).toContain('woman: Sin dinero');
	expect(heard.headers.get('cache-control')).toBe('no-store');
	expect((await browser.get('/today')).html).toContain('credits for your key are used up. The built-in voice reads for now.');
	expect((await browser.post('/settings/listening?/told', {})).status).toBe(200);
	expect((await browser.get('/today')).html).not.toContain('used up');
	expect((await browser.get('/settings/listening')).html).toContain('credits for your key are used up');
});

it('has Azure listen with a key of somebody’s own, which nobody ever sees again', async () => {
	const [ola, jan] = [await setUp(), await setUp()];
	const settings = '/settings/listening';
	const seen: string[] = [];
	const keep = <Answer extends { html: string; headers: Headers }>(answer: Answer) => {
		seen.push(answer.html, JSON.stringify([...answer.headers]));
		return answer;
	};
	const connect = async (azureKey: string, region = 'westeurope') =>
		keep(await ola.post(`${settings}?/connectAzure`, { azureKey, region }));
	const judge = (fields: Record<string, string>) => ola.post(`${settings}?/judge`, fields);

	const { headers } = keep(await ola.get(settings));
	expect(headers.get('permissions-policy')).toContain('microphone=(self)');
	// Nobody can turn on what is not there.
	for (const judged of ['azure', 'constructor', '']) expect((await judge({ judge: judged })).status).toBe(400);
	for (const [key, region, message] of [
		['', 'westeurope', 'Paste a key.'],
		['not a key', 'westeurope', 'does not know this key'],
		[azureKey('unknown'), 'westeurope', 'does not know this key'],
		[azureKey(), 'evil.example/', 'Pick a region.']
	] as const) {
		const { status, html } = await connect(key, region);
		expect([status, html.includes(message)]).toEqual([400, true]);
		if (key) expect(html).not.toContain(key);
	}
	const key = azureKey('mine');
	expect((await connect(` ${key} `, 'northeurope')).status).toBe(200);
	expect(keep(await ola.get(settings)).html).toMatch(/value="azure" checked/);
	for (const page of [`${settings}/__data.json`, '/settings', '/today/__data.json']) keep(await ola.get(page));
	expect((await jan.get(settings)).html).not.toContain('value="azure"');

	expect((await judge({ judge: 'azure', minutes: '90' })).status).toBe(200);
	expect((await ola.get(settings)).html).toContain('value="90"');
	for (const minutes of ['', '0', '1.5', '1e9']) expect((await judge({ judge: 'azure', minutes })).status).toBe(400);
	expect((await judge({ judge: 'off' })).status).toBe(200);
	expect((await jan.post(`${settings}?/removeAzure`, {})).status).toBe(200);
	expect((await ola.get(settings)).html).toContain('value="azure"');
	expect((await ola.post(`${settings}?/removeAzure`, {})).status).toBe(200);
	expect((await ola.get(settings)).html).not.toContain('value="azure"');
	expect(seen.join('\n')).not.toContain(key);
	// Trying a key out is free.
	expect(azure.asked).toEqual([]);
});

it('listens to how somebody says something, if they want that', async () => {
	const ola = await setUp();
	const say = (text: string, recording: Uint8Array<ArrayBuffer> | null = recordingOf(1)) =>
		ola.upload('/pronunciation', { text, ...(recording && { recording: new Blob([recording]) }) });
	const answered = async (sent: ReturnType<typeof say>) => {
		const { status, html } = await sent;
		expect(status).toBe(200);
		return JSON.parse(html);
	};
	const places = { '/practice': 'kind=aloud', '/settings/practice': 'value="aloud"' };
	const canSay = async () => {
		const found = Object.entries(places).map(async ([place, kind]) => (await ola.get(place)).html.includes(kind));
		return Promise.all(found);
	};
	expect(await canSay()).toEqual([false, false]);
	expect(await ola.get('/practice/new?kind=aloud')).toMatchObject({ status: 303, location: '/practice' });
	expect(await answered(say('Hola'))).toEqual({ kind: 'unheard', why: 'down' });
	expect(await ola.post('/practice?/start', { kind: 'aloud' })).toMatchObject({ status: 400 });
	// What is not there stays as it was when the others are saved.
	const settings = { mode: 'choose', length: '5', kind: 'gap' };
	expect((await ola.post('/settings/practice', settings)).status).toBe(200);

	await ola.post('/settings/listening?/connectAzure', { azureKey: azureKey(), region: 'westeurope' });
	expect(await canSay()).toEqual([true, true]);
	// There is nothing to type in it, and nothing to wait for.
	const sheet = await ola.get('/practice/new?kind=aloud');
	expect(sheet.html).toContain('Start 5 exercises');
	expect(sheet.html).not.toContain('How do you want to answer?');
	expect((await ola.get('/progress')).html).not.toContain('Hard to say');
	expect((await ola.get('/settings/practice')).html).toMatch(/value="aloud"[^>]* checked/);

	for (const [text, status] of [['El perro come.', 204], ['', 400], ['a'.repeat(501), 400]] as const)
		expect((await ola.post('/pronunciation/soon', { text })).status).toBe(status);

	azure.troubles.perro = { score: 30, sounds: [{ score: 95 }, { score: 10 }] };
	const heard = await answered(say('El perro come.'));
	expect(heard).toMatchObject({ kind: 'heard', words: [{ verdict: 'fine' }, { word: 'perro', verdict: 'off' }, {}] });
	expect(heard.words[1].start).toBe(3);
	expect((await ola.get('/progress')).html).toMatch(/Hard to say[^]*perro/);
	const tip = await ola.post('/pronunciation/tip', { word: 'perro' });
	expect(JSON.parse(tip.html)).toEqual({ tip: 'Roll your tongue in **perro**.' });
	expect((await ola.post('/pronunciation/tip', { word: 'come' })).status).toBe(404);
	expect((await ola.post('/pronunciation/right', { word: 'perro' })).status).toBe(204);
	expect(await answered(say('perro'))).toMatchObject({ words: [{ verdict: 'fine' }] });

	// Listening spends minutes of theirs, so no other page may ask for it, whatever it sends.
	azure.asked.length = 0;
	const forged = new FormData();
	forged.set('text', 'Hola');
	forged.set('recording', new Blob([recordingOf(1)]), 'take.wav');
	for (const [body, type] of [[forged], [recordingOf(1), 'audio/wav'], [recordingOf(1)]] as const) {
		const headers = { origin: 'https://evil.example', cookie: ola.cookie, ...(type && { 'content-type': type }) };
		const { status } = await fetch(`${ORIGIN}/pronunciation?text=Hola`, { method: 'POST', body, headers });
		expect([400, 403]).toContain(status);
	}
	expect(azure.asked).toEqual([]);

	// The longest recording fits, and nothing much longer.
	expect(await answered(say('Hola', recordingOf(30)))).toMatchObject({ kind: 'heard' });
	expect((await say('Hola', new Uint8Array(1_100_000))).status).toBe(413);
	expect(await answered(say('Hola', new Uint8Array(100)))).toEqual({ kind: 'unheard', why: 'other' });
	for (const text of ['', 'a'.repeat(501)]) expect((await say(text)).status).toBe(400);
	expect((await say('Hola', null)).status).toBe(400);
	expect((await ola.post('/pronunciation', { text: 'Hola', recording: 'x' })).status).toBe(400);

	const { location: round, status } = await ola.post('/practice?/start', { kind: 'aloud' });
	expect(status).toBe(303);
	const page = (await ola.get(round ?? '')).html;
	expect(page).toContain('Can’t talk now');
	expect(page).not.toContain('I don’t know');
	expect((await ola.post(`${round}?/answer`, { number: '1', answer: 'fine' })).status).toBe(200);
	expect((await ola.post(`${round}?/answer`, { number: '2', answer: '0-3' })).status).toBe(200);
	expect((await ola.get(round ?? '')).html).toMatch(/3 of \d/);
	expect((await ola.post(`${round}?/dispute`, { number: '2' })).status).toBe(200);
	expect((await ola.post(`${round}?/later`, { number: '3' })).status).toBe(200);
	expect(ola.setCookie).toMatch(/^quiet=1;.*Max-Age=3600/);
	expect((await ola.get(round ?? '')).html).toContain('All correct');

	// Nobody listens any more, so what is left of it goes, too.
	const next = await ola.post('/practice?/start', { kind: 'aloud', mode: 'type' });
	await ola.post('/settings/listening?/judge', { judge: 'off' });
	expect(await ola.get(next.location ?? '')).toMatchObject({ status: 303, location: '/practice' });
	expect(await canSay()).toEqual([false, false]);
	azure.asked.length = 0;
	azure.troubles = {};
});

it('saves how fast to read aloud', async () => {
	const browser = await setUp();
	expect((await browser.post('/settings/listening?/speed', { speed: '80' })).status).toBe(200);
	expect((await browser.post('/settings/listening?/speed', { speed: '79' })).status).toBe(400);
	expect((await browser.get('/settings')).html).toContain('0.8×');
});

it('has a button for choices only where they cannot save themselves', async () => {
	const browser = await setUp();
	const button = /<noscript>\s*<button[^>]*>Save<\/button>\s*<\/noscript>/;
	for (const page of ['practice', 'words', 'listening', 'claude', 'teacher'])
		expect((await browser.get(`/settings/${page}`)).html).toMatch(button);
	expect((await browser.get('/settings/you')).html).not.toMatch(button);
	expect((await browser.get('/settings/words')).html).not.toContain('Saved');
	expect((await browser.post('/settings/words?/direction', { direction: 'produce' })).html).toContain('Saved');
});

it('says on the page about it that a machine makes the voices', async () => {
	const browser = await setUp();
	const isSaid = async () => (await browser.get('/settings/listening')).html.includes('made by a machine');
	expect(await isSaid()).toBe(true);
	await browser.post('/settings/listening?/connect', { key: GOOD_KEY });
	expect(await isSaid()).toBe(true);
});

it('has something to read for those who wait, once it is written', async () => {
	const browser = await setUp();
	await browser.get('/today');
	const next = async () => JSON.parse((await browser.post('/meanwhile', {})).html);
	await vi.waitFor(async () => expect(await next()).not.toBeNull(), { timeout: 20_000, interval: 50 });
	expect(await next()).toEqual({ text: '**palabra2** is a word.', lang: 'pl', learning: 'es' });
	expect(JSON.parse((await (await setUp()).post('/meanwhile', {})).html)).toBeNull();
});

it('practises', async () => {
	const browser = await setUp();
	const settings = { mode: 'type', length: '5', kind: 'gap' };
	expect((await browser.post('/settings/practice', settings)).status).toBe(200);
	expect((await browser.post('/settings/practice', { ...settings, length: '500' })).status).toBe(400);
	expect((await browser.post('/settings/practice', { ...settings, kind: '' })).status).toBe(400);

	const start = await browser.get('/practice');
	expect(start.html).toContain('Fill the gap');
	expect(start.html).not.toContain('Build a sentence');
	// Of mistakes and words there have to be some.
	expect(start.html.match(/None yet/g)).toHaveLength(2);
	expect(start.html).not.toMatch(/about=(mistakes|words)/);
	for (const nothing of ['', '?about=mistakes', '?about=words', '?about=x', '?kind=build'])
		expect(await browser.get(`/practice/new${nothing}`)).toMatchObject({ status: 303, location: '/practice' });
	// The question before a round is a page over the place, also without JavaScript.
	const sheet = await browser.get('/practice/new?about=topic');
	expect(sheet.html).toMatch(/<dialog[^>]* open[^]*Name a topic or a rule[^]*Make 5 exercises/);
	expect(sheet.html).toContain('Or just one kind of exercise');
	const ask = (fields: Record<string, string>) => browser.post('/practice/new?about=topic&/start', { of: 'topic', ...fields });
	expect(await ask({ about: ' ' })).toMatchObject({ status: 400, html: expect.stringContaining('Name a topic or a rule.') });
	const tooLong = await ask({ about: 'x'.repeat(300) });
	expect(tooLong).toMatchObject({ status: 400, html: expect.stringContaining('Use at most 200 characters.') });
	expect(tooLong.html).toContain('x'.repeat(300));
	// What they choose there counts for this round and for the next.
	const short = (await ask({ about: 'the  time', mode: 'choose', length: '8' })).location ?? '';
	await settles(browser, short, '1 of 8');
	const { html: settled } = await browser.get('/settings/practice');
	expect(settled).toMatch(/value="8"[^>]* checked/);
	expect(settled).toMatch(/value="choose"[^>]* checked/);
	await ask({ about: 'the time', length: '7' });
	expect((await browser.get('/settings/practice')).html).toMatch(/value="8"[^>]* checked/);
	expect((await browser.post(`${short}?/delete`, {})).location).toBe('/practice');
	expect((await browser.get(short)).status).toBe(404);
	expect((await browser.post('/settings/practice', settings)).status).toBe(200);
	const round = (await browser.post('/practice?/start', { mode: 'type' })).location ?? '';
	expect(round).toMatch(/^\/practice\//);
	await settles(browser, round, '1 of 5');
	const number = /name="number" value="(\d+)"/.exec((await browser.get(round)).html)?.[1] ?? '';
	const answer = (fields: Record<string, string>) => browser.post(`${round}?/answer`, { number, ...fields });
	// The answer is not on the page before it is given.
	expect((await browser.get(round)).html).not.toContain('soy');
	expect((await answer({ answer: ' ' })).status).toBe(400);
	expect((await browser.post(`${round}?/hint`, { number })).status).toBe(200);
	for (const action of ['answer', 'hint', 'dispute']) {
		const statusOf = async (forged: string) =>
			(await browser.post(`${round}?/${action}`, { number: forged, answer: 'soy' })).status;
		expect([await statusOf('1.5'), await statusOf('x')]).toEqual([400, 400]);
		expect([await statusOf('99999'), await statusOf('-3'), await statusOf('')]).toEqual([404, 404, 404]);
	}

	const stranger = await setUp();
	expect((await stranger.get(round)).status).toBe(404);
	expect((await stranger.get(`${round}/events`)).status).toBe(404);
	for (const action of ['answer', 'hint', 'dispute', 'again', 'more', 'repeat', 'save', 'delete'])
		expect((await stranger.post(`${round}?/${action}`, { number, answer: 'soy' })).status).toBe(404);

	// What comes back does not make the round longer.
	const { html } = await answer({ answer: 'vale' });
	expect(html).toContain('1 of 5');
	expect(html).toContain('Not quite');
	expect(html).toContain('soy');
	expect((await browser.post(`${round}?/dispute`, { number })).html).toContain('People say both.');
	expect((await browser.get('/practice')).html).toContain('Go on');

	for (;;) {
		const { html } = await browser.get(round);
		const number = /name="number" value="(\d+)"/.exec(html)?.[1];
		if (!number) break;
		await browser.post(`${round}?/answer`, { number, skip: '1' });
	}
	const end = (await browser.get(round)).html;
	expect(end).toContain('1 of 5 right');
	// It went wrong a second time, too.
	expect(end).toMatch(/action="\/lessons\?\/start"[^]*name="about" value="[^"]+"[^]*Talk about this with your teacher/);
	expect(end).toContain('5 new ones');
	expect(end).toContain('Step 2: Talk');
	expect((await browser.post(`${round}?/save`, { term: 'la palabra' })).status).toBe(200);
	await settles(browser, round, 'saved');
	expect((await browser.post(`${round}?/repeat`, {})).location).toMatch(/^\/practice\//);
	expect((await browser.post(`${round}?/more`, {})).location).toMatch(/^\/practice\//);
});

it('makes nothing about a topic twice', async () => {
	const browser = await setUp();
	for (const [place, name] of [['/practice', 'Start 8 exercises'], ['/listening', 'Listen'], ['/reading', 'Read it']] as const) {
		const start = new RegExp(`action="${place}\\?/start"[^]{0,400}${name}`);
		expect((await browser.get(place)).html).toMatch(start);
		const made = (await browser.post(`${place}?/start`, { unit: 'first-words' })).location ?? '';
		expect(made).toMatch(new RegExp(`^${place}/.`));
		await settles(browser, made, place === '/practice' ? '1 of 8' : place === '/listening' ? 'Go to the questions' : 'El gato');
		// They have only looked at it. The next one is about the same, too.
		const { html } = await browser.get(place);
		expect(html).not.toMatch(start);
		expect(html).toContain(`href="${made}"`);
		if (place !== '/practice') continue;
		const more = (await browser.post(`${made}?/more`, {})).location ?? '';
		expect((await browser.post(`${made}?/delete`, {})).location).toBe(place);
		expect((await browser.get(place)).html).toContain(`href="${more}"`);
	}
});

it('has something to listen to, with exercises', async () => {
	const browser = await setUp();
	const kinds = ['reply', 'missing', 'dictation', 'details', 'spot'].map((kind): [string, string] => ['kind', kind]);
	const settings: [string, string][] = [['mode', 'type'], ['length', '12'], ...kinds];
	await browser.post('/settings/practice', settings.slice(0, -1));
	expect((await browser.get('/settings/practice')).html).toMatch(/After a recording.*value="dictation"[^>]* checked/s);
	await browser.post('/settings/practice', settings);
	expect((await browser.get('/listening')).html).toContain('First words');
	expect((await browser.get('/listening/new?form=story')).html).toMatch(/Short[^]*35 words/);
	// In the first topics there would be fewer questions, and easier ones.
	await browser.post('/settings/path', { follow: 'off' });
	const tooLong = await browser.post('/listening?/start', { about: 'x'.repeat(201), form: 'story' });
	expect(tooLong.status).toBe(400);
	expect(tooLong.html).toContain('at most 200 characters');

	expect((await browser.get('/listening/new')).location).toBe('/listening');
	expect((await browser.get('/listening/new?form=story')).html).toMatch(/dialog.*A story.*value="1" checked/s);
	const unnamed = await browser.post('/listening/new?about=topic&/start', { of: 'topic', about: ' ' });
	expect(unnamed.status).toBe(400);
	expect(unnamed.html).toContain('Say what it should be about.');

	const wish = { of: 'topic', about: 'a <b>table</b>', length: '2' };
	const clip = (await browser.post('/listening/new?about=topic&/start', wish)).location ?? '';
	expect(clip).toMatch(/^\/listening\//);
	expect((await browser.get('/listening/new?form=story')).html).toContain('value="2" checked');
	// First they listen. Every line can be heard, also without a script.
	await settles(browser, clip, 'Go to the questions');
	const heard = (await browser.get(clip)).html;
	expect(heard).toContain('About a &lt;b>table&lt;/b>');
	expect(heard).toContain('Two people talking · about 1 min');
	expect(heard).toContain(`<audio controls="" preload="none" src="${clip}/sound/6"`);
	expect(heard).not.toContain('Question 1 of 6');
	// Then they are asked, and hear only what a question is about.
	const asked = (await browser.get(`${clip}?n=1`)).html;
	expect(asked).toContain('What does Ana want?');
	expect(asked).toContain('Question 1 of 6');
	expect(asked).toContain(`src="${clip}/sound/2"`);
	expect(asked).not.toContain(`src="${clip}/sound/3"`);
	// They had got as far as that.
	expect((await browser.get(clip)).html).toContain('You had heard it once.');
	expect((await browser.get(`${clip}?listen`)).html).toContain('Just listen.');
	// What is said is nowhere in the page until it may be read.
	const isSaid = /meaning of line|Restaurante Sol|cerca de la ventana|cuatro|¿Algo más/;
	for (const path of [clip, `${clip}?listen`, `${clip}?n=3`, `${clip}?n=99`, `${clip}?transcript`, `${clip}?done`])
		expect((await browser.get(path)).html).not.toMatch(isSaid);
	const sound = await browser.get(`${clip}/sound/1`);
	expect(sound.status).toBe(200);
	expect(sound.html).toContain('woman: Hola, quería una mesa para cuatro.');
	expect(sound.headers.get('cache-control')).toBe('private, no-cache');
	for (const line of ['7', '-1', '1.5', 'x', '99999999999'])
		expect((await browser.get(`${clip}/sound/${line}`)).status).toBe(404);
	const other = await setUp();
	expect((await other.get(`${clip}/sound/1`)).status).toBe(404);

	const answer = (fields: Record<string, string>) => browser.post(`${clip}?/answer`, fields);
	expect((await answer({ number: '1' })).status).toBe(400);
	for (const number of ['', 'NaN', '1.5', '0', '-1', '7', '99999', '9e99']) {
		expect((await answer({ number, answer: 'A table' })).status).toBe(404);
		expect((await browser.post(`${clip}?/dispute`, { number })).status).toBe(404);
	}
	// Line 2 is right, but the next exercise asks how many people it says.
	const first = (await answer({ number: '1', answer: 'A table' })).html;
	expect(first).toContain('Right');
	expect(first).not.toMatch(isSaid);
	expect((await answer({ number: '2', answer0: 'nueve', answer1: '5' })).html).toContain('Not quite');
	const skipped = (await answer({ number: '3', skip: '1' })).html;
	expect(skipped).toContain('data-next');
	expect(skipped).not.toContain('Not quite');
	expect((await browser.get(clip)).html).toContain('Dictation');
	expect((await answer({ number: '4', answer: 'vale vale' })).html).toContain('Mine is right too');
	expect((await browser.post(`${clip}?/dispute`, { number: '4' })).html).toContain('People say both.');
	await browser.post('/settings/path', { follow: 'on' });
	const home = (await browser.get('/listening')).html;
	expect(home).toContain('2 questions left');

	const read = await browser.post(`${clip}?/transcript`, {});
	expect(read).toMatchObject({ status: 303, location: `${clip}?transcript` });
	const transcript = (await browser.get(read.location ?? '')).html;
	expect(transcript).toContain('Restaurante Sol, buenas tardes.');
	expect(transcript).toContain('meaning of line 7');
	expect(transcript).toContain('You missed this one');
	expect((await browser.post(`${clip}?/save`, { term: '', line: '1' })).status).toBe(400);
	expect((await browser.post(`${clip}?/save`, { term: 'mesa', line: '1' })).status).toBe(200);
	const saved = await browser.post(`${clip}?done=&/save`, { term: 'hermano' });
	expect(saved.status).toBe(200);
	expect(saved.html).toContain('Words to save');
	expect((await browser.get(`${clip}?done`)).html).toContain('Words to save');
	expect((await browser.get('/words')).html).toContain('mesa');

	const another = (await browser.post(`${clip}?/another`, {})).location ?? '';
	expect(another).toMatch(/^\/listening\//);
	await settles(browser, another, 'Otra mesa');

	expect((await browser.post(`${clip}?/delete`, {})).location).toBe('/listening');
	expect((await browser.get(clip)).status).toBe(404);
});

it('deletes a lesson, a language and an account, each only for its owner', async () => {
	const browser = await setUp();
	const other = await setUp();
	const lesson = await startLesson(browser);
	expect((await other.post(`${lesson}?/delete`, {})).status).toBe(404);
	await settles(browser, lesson, 'there');
	expect((await browser.get(lesson)).html).toContain('Delete for good');
	expect((await browser.post(`${lesson}?/delete`, {})).location).toBe('/lessons');
	expect((await browser.get(lesson)).status).toBe(404);

	expect((await browser.get('/settings/language')).html).toContain('Delete Spanish');
	const deleted = await browser.post('/settings/language/delete', { language: 'es' });
	expect(deleted.location).toBe('/settings/language');
	expect((await browser.get('/today')).location).toBe('/settings/language');
	expect((await browser.get('/settings/language')).html).toContain('href="/settings/account"');
	expect((await other.get('/today')).status).toBe(200);

	expect((await other.post('/settings/account', { password: '' })).html).toContain('Enter your password.');
	const wrong = await other.post('/settings/account', { password: 'not my password' });
	expect(wrong.status).toBe(400);
	expect(wrong.html).toContain('This is not your password.');
	expect((await other.post('/settings/account', { password: PASSWORD })).location).toBe('/');
	expect(other.cookie).toBe('');
	expect((await other.get('/today')).location).toBe('/login');

	expect((await browser.get('/settings/account')).status).toBe(200);
});

it('starts the path again, or the whole language from zero', async () => {
	const browser = await setUp();
	const page = async (path = '') => (await browser.get(`/settings/start-over${path}`)).html;
	expect(await page()).toContain('You are at its first topic already.');
	expect((await browser.get('/settings/start-over/path')).location).toBe('/settings/start-over');

	const lesson = await startLesson(browser);
	await settles(browser, lesson, 'there');
	await browser.post('/words/own', { own: 'la manzana = jabłko' });
	await browser.post('/path?/know', { unit: 'first-words' });
	expect(await page()).toContain('href="/settings/start-over/path"');
	const path = await page('/path');
	for (const text of ['Your place: About me', '1 finished topic', '1 lesson', 'Start A1 again']) expect(path).toContain(text);
	expect(path).not.toContain('Go back to A1');

	// From a page about another language.
	await browser.post('/settings/start-over/path', { language: 'fr', level: 'A1' });
	expect(await page()).toContain('href="/settings/start-over/path"');
	expect((await browser.post('/settings/start-over/path', { language: 'es', level: 'A1' })).location).toBe('/today');
	expect(await page()).toContain('You are at its first topic already.');
	expect((await browser.get(lesson)).status).toBe(200);

	// Once they are further, they can begin with A1 again.
	await browser.post('/settings/level', { choice: 'B1' });
	await browser.post('/path?/skip', { unit: 'telling-stories' });
	expect(await page('/path')).toContain('Go back to A1');
	await browser.post('/settings/start-over/path', { language: 'es', level: 'A1' });
	expect((await browser.get('/settings')).html).toContain('A1 Beginner');

	const zero = await page('/zero');
	for (const text of ['1 lesson', '1 word and its reviews', 'Save 1 word', 'Delete and start from zero']) expect(zero).toContain(text);
	const file = await browser.download('/words/anki/export', { which: 'whole', progress: 'on' });
	expect((await browser.post('/settings/start-over/zero', { language: 'es' })).location).toBe('/settings/level');
	expect((await browser.get('/today')).location).toBe('/settings/level');
	expect((await browser.post('/settings/level', { choice: 'A1' })).location).toBe('/learn/first-words');
	expect((await browser.get('/today')).html).toContain('Say hello and goodbye');
	expect((await browser.get(lesson)).status).toBe(404);
	expect((await browser.get('/words')).html).toContain('No words yet');
	expect(await page('/zero')).not.toContain('Save 1 word');
	// What they saved is there for them again.
	expect((await browser.upload('/words/anki?/upload', { file })).status).toBe(200);
	const deck = 'Tonguetied::Spanish';
	const fields = { term0: '0', meaning0: '1', example0: '2', exampleMeaning0: '3', note0: '4' };
	expect((await browser.post('/words/anki?/import', { ...fields, deck, progress: 'on' })).location).toContain('added=1&merged=0');
});

it('keeps the first account while there are others', async () => {
	const owner = new Browser();
	await owner.post('/login', { username: 'person1', password: PASSWORD });
	expect((await owner.get('/settings/account')).html).toContain('This is the first account.');
	expect((await owner.post('/settings/account', { password: PASSWORD })).status).toBe(409);
});

// Last, because it takes the server away.
it('shuts down cleanly, even in the middle of a lesson', async () => {
	const browser = await setUp();
	await browser.post('/settings/claude?/models', { teacher: 'slow', helper: 'sonnet' });
	const lesson = await startLesson(browser);
	const watching = await fetch(`${ORIGIN}${lesson}/events`, {
		headers: { cookie: browser.cookie }
	});
	const exit = once(server, 'exit');
	server.kill('SIGTERM');
	expect(await exit).toEqual([0, null]);
	expect(await watching.text()).toContain('{"done":true}');
});
