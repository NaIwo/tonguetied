import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { askClaude, forgetRefusal } from './claude.ts';
import {
	cancelLogin,
	finishLogin,
	forgetConnection,
	getAttempt,
	getConnection,
	startLogin
} from './claude-login.ts';

const ask = (model = 'opus') =>
	askClaude({ user: 'sam', task: 'test', model, effort: 'low', system: 'Teach.', prompt: 'Hola' });

/** With the page that is open now. */
const finish = (code: string) => finishLogin(getAttempt()?.id ?? '', code);

beforeEach(async () => {
	process.env.CLAUDE_CONFIG_DIR = await mkdtemp(join(tmpdir(), 'sign-in-test-'));
});
afterEach(() => {
	cancelLogin();
	forgetConnection();
	forgetRefusal();
	delete process.env.CLAUDE_CONFIG_DIR;
	delete process.env.CLAUDE_CODE_OAUTH_TOKEN;
});

it('connects an account with the code from the other page', async () => {
	expect(await getConnection()).toEqual({ state: 'signed-out', token: false });
	expect(await startLogin()).toBe(true);
	expect(getAttempt()?.address).toBe('https://claude.ai/oauth/authorize?state=x');
	expect(await finish('good#code')).toBeNull();
	expect(getAttempt()).toBeNull();
	expect(await getConnection()).toEqual({ state: 'connected', token: false });
});

it('gives another chance with half of a code, and a new start after a wrong one', async () => {
	await startLogin();
	expect(await finish('good')).toContain('not the whole code');
	expect(getAttempt()).not.toBeNull();
	expect(await finish('still not')).toContain('not the whole code');
	expect(await finish('wrong#code')).toContain('did not work');
	expect(getAttempt()).toBeNull();
	expect(await finish('good#code')).toContain('Start again');
	expect((await getConnection()).state).toBe('signed-out');
});

it('has one attempt at a time', async () => {
	await startLogin();
	const first = getAttempt()?.id ?? '';
	await startLogin();
	expect(await finishLogin(first, 'old#code')).toContain('out of date');
	expect(await finish('good#code')).toBeNull();
});

it('notices an account that has stopped working', async () => {
	process.env.CLAUDE_CODE_OAUTH_TOKEN = 'x';
	await expect(ask('signed-out')).rejects.toThrow();
	expect(await getConnection()).toEqual({ state: 'refused', token: true });
	await ask();
	expect((await getConnection()).state).not.toBe('refused');
});

it('says so when Claude Code cannot be started', async () => {
	const installed = process.env.CLAUDE_BIN;
	process.env.CLAUDE_BIN = '/nowhere/claude';
	expect(await startLogin()).toBe(false);
	expect((await getConnection()).state).toBe('signed-out');
	process.env.CLAUDE_BIN = installed;
});
