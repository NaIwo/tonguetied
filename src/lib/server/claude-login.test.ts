import { access, mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { askClaude, forgetRefusal } from './claude.ts';
import {
	cancelLogin,
	canSignOut,
	finishLogin,
	forgetConnection,
	getAttempt,
	getConnection,
	signOut,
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

it('signs out, also when Claude Code does not do it', async () => {
	await startLogin();
	await finish('good#code');
	const credentials = join(process.env.CLAUDE_CONFIG_DIR ?? '', '.credentials.json');
	const others = ['.claude.json', 'backups'].map((name) => join(process.env.CLAUDE_CONFIG_DIR ?? '', name));
	await writeFile(credentials, '{}');
	await writeFile(others[0]!, '{}');
	await mkdir(others[1]!);
	await writeFile(join(others[1]!, '.claude.json.backup.1'), '{}');
	await startLogin();
	const installed = process.env.CLAUDE_BIN;
	process.env.CLAUDE_BIN = '/nowhere/claude';
	await signOut();
	process.env.CLAUDE_BIN = installed;
	expect(getAttempt()).toBeNull();
	for (const file of [credentials, ...others]) await expect(access(file)).rejects.toThrow();
	await signOut();
	expect((await getConnection()).state).toBe('signed-out');
});

it('only signs out of an account of its own', async () => {
	expect(canSignOut()).toBe(true);
	process.env.CLAUDE_CODE_OAUTH_TOKEN = 'x';
	expect(canSignOut()).toBe(false);
	delete process.env.CLAUDE_CODE_OAUTH_TOKEN;
	delete process.env.CLAUDE_CONFIG_DIR;
	expect(canSignOut()).toBe(false);
	const installed = process.env.CLAUDE_BIN;
	// Would leave a mark if it was started.
	process.env.CLAUDE_BIN = '/nowhere/claude';
	const said = vi.spyOn(console, 'error');
	await signOut();
	expect(said).not.toHaveBeenCalled();
	said.mockRestore();
	process.env.CLAUDE_BIN = installed;
});

it('says so when Claude Code cannot be started', async () => {
	const installed = process.env.CLAUDE_BIN;
	process.env.CLAUDE_BIN = '/nowhere/claude';
	expect(await startLogin()).toBe(false);
	expect((await getConnection()).state).toBe('signed-out');
	process.env.CLAUDE_BIN = installed;
});
