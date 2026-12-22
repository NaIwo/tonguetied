// Talks to the production build over HTTP, the way a browser without JavaScript does.
import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

const ORIGIN = 'http://localhost:3999';
const PASSWORD = 'good-password';
let server: ChildProcess;
let counter = 0;

beforeAll(async () => {
	server = spawn('node', ['build'], {
		env: { ...process.env, PORT: '3999', ORIGIN },
		stdio: ['ignore', 'ignore', 'inherit']
	});
	await vi.waitFor(async () => expect((await fetch(`${ORIGIN}/health`)).status).toBe(200), {
		timeout: 15_000,
		interval: 100
	});
}, 20_000);

afterAll(() => {
	server.kill('SIGKILL');
});

class Browser {
	cookie = '';
	setCookie = '';

	async #request(path: string, init: RequestInit = {}) {
		const response = await fetch(ORIGIN + path, {
			...init,
			redirect: 'manual',
			headers: { accept: 'text/html', origin: ORIGIN, cookie: this.cookie, ...init.headers }
		});
		const set = response.headers.get('set-cookie');
		if (set) {
			this.setCookie = set;
			this.cookie = set.split(';')[0] ?? '';
		}
		return {
			status: response.status,
			location: response.headers.get('location'),
			headers: response.headers,
			// Without the comments Svelte leaves between its blocks.
			html: (await response.text()).replace(/<!--.*?-->/g, '')
		};
	}

	get = (path: string) => this.#request(path);
	post = (path: string, fields: Record<string, string>, headers = {}) =>
		this.#request(path, { method: 'POST', body: new URLSearchParams(fields), headers });
}

async function signUp() {
	const browser = new Browser();
	const username = `person${++counter}`;
	const response = await browser.post('/signup', { username, password: PASSWORD });
	expect(response).toMatchObject({ status: 303, location: '/teacher' });
	return { browser, username };
}

/** Signed in and ready for lessons. */
async function setUp() {
	const { browser } = await signUp();
	await browser.post('/settings?/native', { native: 'pl' });
	await browser.post('/settings?/language', { language: 'es' });
	const done = await browser.post('/settings?/level', { level: 'A1' });
	expect(done).toMatchObject({ status: 303, location: '/teacher' });
	return browser;
}

async function startLesson(browser: Browser, text = 'the time') {
	const { status, location } = await browser.post('/teacher?/start', { text });
	expect(status).toBe(303);
	return location ?? '';
}

const settles = (browser: Browser, path: string, text: string) =>
	vi.waitFor(async () => expect((await browser.get(path)).html).toContain(text), {
		timeout: 5000,
		interval: 50
	});

it('keeps strangers out of everything behind the sign-in', async () => {
	const stranger = new Browser();
	const signIn = { status: 303, location: '/login' };
	const lesson = '/teacher/01a29ee7-6456-7a1f-ae02-a97d0eeb5820';
	for (const path of ['/settings', '/settings/teacher', '/teacher', '/teacher/lessons', '/teacher/events', lesson, `${lesson}/events`])
		expect(await stranger.get(path)).toMatchObject(signIn);
	for (const action of ['language', 'native', 'level', 'interests', 'name', 'password'])
		expect(await stranger.post(`/settings?/${action}`, {})).toMatchObject(signIn);
	for (const action of ['/settings/teacher?/style', '/teacher?/start', `${lesson}?/send`])
		expect(await stranger.post(action, {})).toMatchObject(signIn);
});

it('signs up with a cookie that scripts cannot read', async () => {
	const { browser } = await signUp();
	expect(browser.setCookie).toMatch(/HttpOnly/i);
	expect(browser.setCookie).toMatch(/SameSite=Lax/i);
	expect((await browser.get('/settings')).html).toContain('I speak');
	expect(await browser.get('/')).toMatchObject({ status: 303, location: '/teacher' });
	expect(await browser.get('/teacher')).toMatchObject({ status: 303, location: '/settings' });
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
	const save = async (action: string, fields: Record<string, string>) =>
		(await browser.post(action.includes('?') ? `/settings/${action}` : `/settings?/${action}`, fields))
			.status;
	expect(await save('name', { name: ' <b>Sam</b> ' })).toBe(200);
	expect(await save('interests', { interests: 'climbing\r\njazz' })).toBe(200);
	expect(await save('teacher?/models', { teacher: 'fable', helper: 'haiku' })).toBe(200);
	expect(await save('teacher?/style', { style: 'cheeky' })).toBe(200);

	expect(await save('language', { language: 'xx' })).toBe(400);
	expect(await save('language', { language: 'pl' })).toBe(400);
	expect(await save('native', { native: 'es' })).toBe(400);
	expect(await save('level', { level: 'D1' })).toBe(400);
	expect(await save('interests', { interests: 'x'.repeat(1001) })).toBe(400);
	expect(await save('teacher?/models', { teacher: '--resume', helper: 'haiku' })).toBe(400);
	expect(await save('teacher?/style', { style: 'rude' })).toBe(400);
	expect(await save('name', { name: ' ' })).toBe(400);

	const html = (await browser.get('/settings')).html + (await browser.get('/settings/teacher')).html;
	for (const value of ['value="&lt;b>Sam&lt;/b>"', 'climbing\njazz', 'value="fable"', 'value="haiku"'])
		expect(html).toContain(value);
	for (const chosen of ['name="native" value="pl"', 'name="language" value="es"', 'name="level" value="A1"', 'name="style" value="cheeky"'])
		expect(html).toContain(`${chosen} aria-pressed="true"`);
});

it('teaches a lesson to a browser without JavaScript', async () => {
	const browser = await setUp();
	expect((await browser.get('/teacher')).html).toContain('http-equiv="refresh"');
	await settles(browser, '/teacher', 'Telling the time</button>');
	const lesson = await startLesson(browser);
	await settles(browser, lesson, 'Hola</strong> &lt;b>there&lt;/b>');

	const sent = await browser.post(`${lesson}?/send`, { text: 'son la una' });
	expect(sent.html).toContain('http-equiv="refresh"');
	await settles(browser, lesson, 'es</ins> la una');
	expect((await browser.get(lesson)).html).toContain('One hour.<br/>Not two.');
	expect((await browser.post(`${lesson}?/send`, { text: ' ' })).status).toBe(400);

	await browser.post(`${lesson}?/finish`, {});
	await settles(browser, lesson, 'You can say what time it is.');
	expect((await browser.get('/teacher/lessons')).html).toContain('A lesson</span>');
	expect((await browser.get('/settings')).html).toContain('climbing');
});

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
	for (const path of [lesson, `${lesson}/events`, '/teacher/nothing'])
		expect((await stranger.get(path)).status).toBe(404);
	for (const action of ['send', 'retry', 'finish'])
		expect((await stranger.post(`${lesson}?/${action}`, { text: 'Hola' })).status).toBe(404);
});

it('changes the password, keeping this device signed in and no other', async () => {
	const { browser, username } = await signUp();
	const phone = new Browser();
	expect((await phone.post('/login', { username, password: PASSWORD })).status).toBe(303);

	const wrong = await browser.post('/settings?/password', { current: 'wrong', next: 'new-password' });
	expect(wrong.status).toBe(400);
	const right = await browser.post('/settings?/password', { current: PASSWORD, next: 'new-password' });
	expect(right.status).toBe(200);

	expect((await browser.get('/settings')).status).toBe(200);
	expect((await phone.get('/settings')).status).toBe(303);
});

it('makes the old cookie useless after signing out', async () => {
	const { browser } = await signUp();
	const thief = new Browser();
	thief.cookie = browser.cookie;
	expect(await browser.post('/settings?/logout', {})).toMatchObject({ status: 303, location: '/' });
	expect((await thief.get('/settings')).status).toBe(303);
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
	expect((await browser.post('/settings?/name', { name: 'X' }, foreign)).status).toBe(403);
});

it('sends security headers', async () => {
	const { headers } = await new Browser().get('/login');
	expect(headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
	expect(headers.get('x-content-type-options')).toBe('nosniff');
	expect(headers.get('cache-control')).toBe('no-store');
});

it('takes one message at a time, and only so many in an hour', async () => {
	const browser = await setUp();
	await browser.post('/settings/teacher?/models', { teacher: 'slow', helper: 'slow' });
	const lesson = await startLesson(browser);
	expect((await browser.post(`${lesson}?/send`, { text: 'Hola' })).status).toBe(409);
	let status = 200;
	for (let i = 0; i < 125 && status === 200; i++)
		({ status } = await browser.post('/teacher?/retry', {}));
	expect(status).toBe(429);
	expect((await browser.post('/teacher?/start', { text: 'Hola' })).status).toBe(429);
});

// Keep this test last: it stops the server.
it('shuts down cleanly, even in the middle of a lesson', async () => {
	const browser = await setUp();
	await browser.post('/settings/teacher?/models', { teacher: 'slow', helper: 'sonnet' });
	const lesson = await startLesson(browser);
	const watching = await fetch(`${ORIGIN}${lesson}/events`, {
		headers: { cookie: browser.cookie }
	});
	const exit = once(server, 'exit');
	server.kill('SIGTERM');
	expect(await exit).toEqual([0, null]);
	expect(await watching.text()).toContain('{"done":true}');
});
