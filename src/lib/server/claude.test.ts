import { describe, expect, it, vi } from 'vitest';
import { askClaude, endClaude, prepareClaude, trackUsage, type ClaudeRequest, type ClaudeUsage } from './claude.ts';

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

it('has what nobody waits for let the rest go first', async () => {
	const order: string[] = [];
	const from = (name: string, isAhead = false) =>
		ask({ model: 'half-a-second', isAhead }).then(() => order.push(name));
	await Promise.all([from('ahead 1', true), from('ahead 2', true), from('one'), from('two')]);
	expect(order.at(-1)).toBe('ahead 2');
	expect(order.slice(0, 3).toSorted()).toEqual(['ahead 1', 'one', 'two']);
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

it('counts what a search takes', async () => {
	const seen: ClaudeUsage[] = [];
	trackUsage((_, usage) => seen.push(usage));
	await ask({ prompt: '[search]', web: true });
	trackUsage(() => {});
	expect(seen).toEqual([{ input: 103, cacheWrites: 5, cacheReads: 7, output: 31 }]);
});

it('keeps tools, the project and secrets out of reach', async () => {
	process.env.PGPASSWORD ??= 'secret';
	vi.stubEnv('TONGUETIED_SECRET', 'secret');
	const { text } = await ask({ prompt: '/help [debug]' });
	const { prompt, args, env, cwd } = JSON.parse(text.replace(/<\/?reply>/g, '').split('\n').slice(1).join('\n'));
	expect(prompt).not.toMatch(/^\//);
	expect(args).toEqual(expect.arrayContaining(['--restricted', '--safe-mode', '--strict-mcp-config']));
	expect(args[args.indexOf('--tools') + 1]).toBe('');
	expect(args).not.toContain('--allowedTools');
	expect(env).toContain('CLAUDE_CODE_DISABLE_ATTACHMENTS');
	expect(env.filter((name: string) => /^PG|ORIGIN|PASSWORD|SECRET/.test(name))).toEqual([]);
	vi.unstubAllEnvs();
	expect(cwd).toMatch(/tonguetied-claude$/);
});

it('may only search the web when it is told so, and nothing else', async () => {
	const { text } = await ask({ prompt: '[debug]', web: true });
	const { args } = JSON.parse(text.replace(/<\/?reply>/g, '').split('\n').slice(1).join('\n'));
	const after = (name: string) => args[args.indexOf(name) + 1];
	expect([after('--tools'), after('--allowedTools')]).toEqual(['WebSearch', 'WebSearch']);
	expect(after('--permission-mode')).toBe('dontAsk');
	expect(args).toEqual(expect.arrayContaining(['--restricted', '--safe-mode', '--strict-mcp-config']));
});

it('names the sites it has found something on, each once and only safe addresses', async () => {
	const seen: string[] = [];
	const asked = { prompt: '[search]', onSearch: () => seen.push('searching') };
	const { sources, text } = await ask({ ...asked, web: true, onText: (text) => seen.push(text) });
	expect(sources).toEqual([
		'https://www.example.com/won?a=1&b=2',
		'https://es.example.org/quien',
		'https://news.example.net/a'
	]);
	expect(seen.slice(0, 2)).toEqual(['Let me look.', 'searching']);
	expect(text).not.toContain('Let me look');
	expect(seen.at(-1)).toBe(text);
	expect((await ask(asked)).sources).toEqual([]);
	expect(seen.filter((one) => one === 'searching')).toHaveLength(1);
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

const NOTHING = '00000000-0000-4000-8000-000000000000';
/** What the process was started with. */
const seenBy = (text: string) =>
	JSON.parse(text.replace(/<\/?reply>/g, '').split('\n').filter((line) => line.startsWith('{')).join('\n')) as {
		args: string[];
		prompt: string;
	};

it('goes back to where a conversation was', async () => {
	const { session, at } = await ask();
	expect(at).toMatch(/^[0-9a-f-]{36}$/);
	const { args } = seenBy((await ask({ session, resumeAt: at, prompt: '[debug]' })).text);
	expect(args.slice(args.indexOf('--resume'))).toEqual(['--resume', session, '--resume-session-at', at]);
	await expect(ask({ session, resumeAt: NOTHING })).rejects.toMatchObject({ failure: 'unknown-session' });
});

it('is ended when nobody wants the answer any more', async () => {
	const seen: ClaudeUsage[] = [];
	trackUsage((_, usage) => seen.push(usage));
	const stop = new AbortController();
	const begun = Promise.withResolvers<void>();
	const answers = [1, 2, 3].map(() =>
		ask({ model: 'endless', signal: stop.signal, onText: () => begun.resolve() }).catch((error) => error)
	);
	await begun.promise;
	stop.abort();
	// The third had not even begun.
	for (const answer of await Promise.all(answers)) expect(answer).toMatchObject({ failure: 'dropped' });
	// What was written until then has been paid for.
	expect(seen.length).toBeGreaterThan(0);
	trackUsage(() => {});
	await expect(ask({ signal: stop.signal })).rejects.toMatchObject({ failure: 'dropped' });
	expect((await ask()).text).toContain('Hola');
});

describe('one that has started already', () => {
	const request = { user: 'sam', task: 'test', model: 'opus', effort: 'low', system: 'Teach.' } as const;
	/** They read what they are asked from a stream, and the others do not. */
	const isPrepared = async (more: Partial<ClaudeRequest> = {}) =>
		seenBy((await ask({ prompt: '[debug]', ...more })).text).args.includes('--input-format');

	it('answers what is asked later, once', async () => {
		prepareClaude(request);
		prepareClaude(request);
		expect(await isPrepared()).toBe(true);
		expect(await isPrepared()).toBe(false);
	});

	it('is only for the very same request', async () => {
		prepareClaude({ ...request, system: 'Teach well.' });
		expect(await isPrepared()).toBe(false);
		expect(await isPrepared({ user: 'eva', system: 'Teach well.' })).toBe(false);
		expect(await isPrepared({ system: 'Teach well.' })).toBe(true);
	});

	it('is never used when the conversation has gone on without it', async () => {
		const { session } = await ask();
		prepareClaude({ ...request, session });
		await ask({ session, system: 'Something new.' });
		expect(await isPrepared({ session })).toBe(false);
		prepareClaude({ ...request, session });
		expect(await isPrepared({ session })).toBe(true);
	});

	it('ends with whom it is for, and makes room for others', async () => {
		prepareClaude({ ...request, user: 'ida' });
		await endClaude('ida');
		for (const system of ['One.', 'Two.', 'Three.', 'Four.']) prepareClaude({ ...request, system });
		expect(await isPrepared({ system: 'One.' })).toBe(false);
		for (const system of ['Two.', 'Three.', 'Four.']) expect(await isPrepared({ system })).toBe(true);
	});

	it('is there again when something else may be asked in the same place', async () => {
		const { session, at } = await ask();
		const place = { session, resumeAt: at, belongsTo: ['lesson'], mayComeAgain: true };
		expect(await isPrepared(place)).toBe(false);
		expect(await isPrepared(place)).toBe(true);
		// The session keeps its instructions, whatever is known about somebody by now.
		expect(await isPrepared({ ...place, system: 'Teach well.', mayComeAgain: false })).toBe(true);
		expect(await isPrepared(place)).toBe(false);
		// From the beginning, as there was no session yet.
		expect(await isPrepared({ belongsTo: ['lesson'], mayComeAgain: true })).toBe(false);
		expect(await isPrepared({ belongsTo: ['lesson'] })).toBe(true);
	});

	it('is dropped when the same lesson goes on somewhere else', async () => {
		await ask({ belongsTo: ['lesson'], mayComeAgain: true });
		const { session } = await ask({ belongsTo: ['other'] });
		await ask({ session, belongsTo: ['lesson'] });
		expect(await isPrepared({ belongsTo: ['lesson'] })).toBe(false);
	});
});

it('fails when Claude Code is not installed', async () => {
	const installed = process.env.CLAUDE_BIN;
	process.env.CLAUDE_BIN = '/nowhere/claude';
	await expect(ask()).rejects.toMatchObject({ failure: 'failed' });
	process.env.CLAUDE_BIN = installed;
	expect((await ask()).text).toContain('Hola');
});
