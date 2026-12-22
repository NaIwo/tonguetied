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
			html: await response.text()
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
	expect(response).toMatchObject({ status: 303, location: '/profile' });
	return { browser, username };
}

it('keeps strangers out of the profile', async () => {
	const stranger = new Browser();
	const signIn = { status: 303, location: '/login' };
	expect(await stranger.get('/profile')).toMatchObject(signIn);
	for (const action of ['language', 'name', 'password'])
		expect(await stranger.post(`/profile?/${action}`, {})).toMatchObject(signIn);
});

it('signs up with a cookie that scripts cannot read', async () => {
	const { browser, username } = await signUp();
	expect(browser.setCookie).toMatch(/HttpOnly/i);
	expect(browser.setCookie).toMatch(/SameSite=Lax/i);
	expect((await browser.get('/profile')).html).toContain(`>${username}</h1>`);
	expect(await browser.get('/')).toMatchObject({ status: 303, location: '/profile' });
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

it('shows saved profile data right away', async () => {
	const { browser } = await signUp();
	const language = await browser.post('/profile?/language', { language: 'es' });
	expect(language.html).toContain('You are learning Spanish');
	const name = await browser.post('/profile?/name', { name: ' <b>Sam</b> ' });
	expect(name.html).toContain('&lt;b>Sam&lt;/b></h1>');

	expect((await browser.post('/profile?/language', { language: 'xx' })).status).toBe(400);
	expect((await browser.post('/profile?/name', { name: ' ' })).status).toBe(400);
	const { html } = await browser.get('/profile');
	expect(html).toContain('You are learning Spanish');
	expect(html).toContain('&lt;b>Sam&lt;/b></h1>');
});

it('changes the password, keeping this device signed in and no other', async () => {
	const { browser, username } = await signUp();
	const phone = new Browser();
	expect((await phone.post('/login', { username, password: PASSWORD })).status).toBe(303);

	const wrong = await browser.post('/profile?/password', { current: 'wrong', next: 'new-password' });
	expect(wrong.status).toBe(400);
	const right = await browser.post('/profile?/password', { current: PASSWORD, next: 'new-password' });
	expect(right.status).toBe(200);

	expect((await browser.get('/profile')).status).toBe(200);
	expect((await phone.get('/profile')).status).toBe(303);
});

it('makes the old cookie useless after signing out', async () => {
	const { browser } = await signUp();
	const thief = new Browser();
	thief.cookie = browser.cookie;
	expect(await browser.post('/profile?/logout', {})).toMatchObject({ status: 303, location: '/' });
	expect((await thief.get('/profile')).status).toBe(303);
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
	expect((await browser.post('/profile?/name', { name: 'X' }, foreign)).status).toBe(403);
});

it('sends security headers', async () => {
	const { headers } = await new Browser().get('/login');
	expect(headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
	expect(headers.get('x-content-type-options')).toBe('nosniff');
	expect(headers.get('cache-control')).toBe('no-store');
});

// Keep this test last: it stops the server.
it('shuts down cleanly', async () => {
	const exit = once(server, 'exit');
	server.kill('SIGTERM');
	expect(await exit).toEqual([0, null]);
});
