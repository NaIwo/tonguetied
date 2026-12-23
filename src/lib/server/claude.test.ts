import { expect, it, vi } from 'vitest';
import { askClaude, trackUsage, type ClaudeRequest, type ClaudeUsage } from './claude.ts';

const ask = (request: Partial<ClaudeRequest> = {}) =>
	askClaude({ user: 'sam', task: 'test', model: 'opus', effort: 'low', system: 'Teach.', prompt: 'Hola', ...request });

it('returns the text, showing it while it is being written', async () => {
	const seen: string[] = [];
	const answer = await ask({ onText: (text) => seen.push(text) });
	expect(answer.text).toBe('<title>A lesson</title>\n<reply>**Hola** <b>there</b></reply>');
	expect(seen.at(0)).toBe('<title>A lesson</title>\n');
	expect(seen.at(-1)).toBe(answer.text);
});

it('continues a session', async () => {
	const { session } = await ask();
	const next = await ask({ session });
	expect(next.session).toBe(session);
	expect(next.text).not.toContain('<title>');
});

it('answers everybody when many ask at once', async () => {
	const answers = await Promise.all(Array.from({ length: 9 }, () => ask()));
	expect(new Set(answers.map(({ session }) => session)).size).toBe(9);
});

it('does not let one person keep the others waiting', async () => {
	const order: string[] = [];
	const from = (user: string) =>
		ask({ user, model: 'half-a-second' }).then(() => order.push(user));
	await Promise.all([...Array.from({ length: 6 }, () => from('sam')), from('eva')]);
	expect(order.indexOf('eva')).toBeLessThan(3);
});

it('returns data that follows a schema', async () => {
	const { data } = await ask({ schema: { properties: { greeting: {} } } });
	expect(data).toHaveProperty('greeting');
});

it('only pays for a cache where somebody goes on', async () => {
	expect((await ask({ prompt: '[debug]' })).text).toContain('"caching":"on"');
	expect((await ask({ prompt: '[debug]', once: true })).text).toContain('"caching":"off"');
});

it('counts what an answer has cost that was cut off', async () => {
	const seen: ClaudeUsage[] = [];
	trackUsage((_, usage) => seen.push(usage));
	await expect(ask({ model: 'endless', timeout: 1500 })).rejects.toMatchObject({ failure: 'failed' });
	expect(seen).toEqual([{ input: 3, cacheWrites: 5, cacheReads: 7, output: 1 }]);
	await ask();
	expect(seen).toHaveLength(2);
	trackUsage(() => {});
});

it('keeps tools, the project and secrets out of reach', async () => {
	process.env.PGPASSWORD ??= 'secret';
	vi.stubEnv('TONGUETIED_SECRET', 'secret');
	const { text } = await ask({ prompt: '/help [debug]' });
	const { prompt, args, env, cwd } = JSON.parse(text.replace(/<\/?reply>/g, '').split('\n').slice(1).join('\n'));
	expect(prompt).not.toMatch(/^\//);
	expect(args).toEqual(expect.arrayContaining(['--restricted', '--safe-mode', '--strict-mcp-config']));
	expect(args[args.indexOf('--tools') + 1]).toBe('');
	expect(env).toContain('CLAUDE_CODE_DISABLE_ATTACHMENTS');
	expect(env.filter((name: string) => /^PG|ORIGIN|PASSWORD|SECRET/.test(name))).toEqual([]);
	vi.unstubAllEnvs();
	expect(cwd).toMatch(/tonguetied-claude$/);
});

it.each([
	['no-such-model', 'unknown-model'],
	['signed-out', 'signed-out'],
	['crash', 'failed']
])('says why it failed: %s', async (model, failure) => {
	await expect(ask({ model })).rejects.toMatchObject({ failure });
});

it('notices that a session is gone', async () => {
	const session = '00000000-0000-4000-8000-000000000000';
	await expect(ask({ session })).rejects.toMatchObject({ failure: 'unknown-session' });
});

it('fails when Claude Code is not installed', async () => {
	const installed = process.env.CLAUDE_BIN;
	process.env.CLAUDE_BIN = '/nowhere/claude';
	await expect(ask()).rejects.toMatchObject({ failure: 'failed' });
	process.env.CLAUDE_BIN = installed;
	expect((await ask()).text).toContain('Hola');
});
