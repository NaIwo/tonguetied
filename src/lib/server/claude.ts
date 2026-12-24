// Runs Claude Code without a window (`claude -p`), using whatever account it is signed in to.
// It is only used to write text: every tool is off, except that a request may let it search the web.
// It starts in an empty directory with an environment that contains none of the app's secrets.
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdirSync, realpathSync } from 'node:fs';
import { readdir, rm, stat } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { CLAUDE_SIGNED_OUT } from '../failures.ts';
import { inOneAlphabet } from './alphabets.ts';
import { describeError } from './log.ts';
import { sourcesOf } from './sources.ts';

/** A picture or a PDF. */
export type ClaudeFile = { type: string; data: Uint8Array };

export type ClaudeRequest = {
	/** Whom it is for, so that one person cannot keep everybody else waiting. */
	user: string;
	/** Ids of what else it belongs to, to end it with that. See `endClaude`. */
	belongsTo?: readonly string[];
	/** What it is for, such as "lesson", to see what costs how much. */
	task: string;
	model: string;
	effort: 'low' | 'medium' | 'high';
	/** False for what there is nothing to think about. Even at low effort it can cost most of it. */
	thinks?: boolean;
	/** Instructions. A resumed session keeps the ones it started with. */
	system: string;
	prompt: string;
	/** What the prompt is about. */
	files?: ClaudeFile[];
	/** In milliseconds, for an answer that takes longer than a few minutes. */
	timeout?: number;
	/** Continue this session. */
	session?: string | null;
	/** Only up to here, see `at` of an answer. What was said after that is forgotten. */
	resumeAt?: string | undefined;
	/** Ends it when nobody wants the answer any more. It then fails with `dropped`. */
	signal?: AbortSignal;
	/** Nobody will continue this one, so it is not kept. */
	once?: boolean;
	/** Nobody waits for it, so it lets everything else go first. */
	isAhead?: boolean;
	/** Something else may be asked in its place before long, so everything is made ready for that at once. */
	mayComeAgain?: boolean;
	/** JSON Schema of the answer, which is then in `data`. Never continued either. */
	schema?: object;
	/** May search the web, and nothing else: opening pages could lead into the network of the app. */
	web?: boolean;
	/** Called when it begins to search. */
	onSearch?: () => void;
	/** Called with all the text written so far. */
	onText?: (text: string) => void;
};
/** In tokens. */
export type ClaudeUsage = { input: number; cacheWrites: number; cacheReads: number; output: number };
type Tracker = (request: ClaudeRequest, usage: ClaudeUsage) => void;
let track: Tracker = () => {};
/** Has every answer reported, also of those that failed in the end. */
export const trackUsage = (tracker: Tracker) => void (track = tracker);

export type ClaudeAnswer = {
	text: string;
	data: unknown;
	session: string;
	/** Where in the session it is, to go back there. */
	at: string;
	/** Addresses of what it has looked up, as far as there are any to show. */
	sources: string[];
	hasSearched: boolean;
};

export type ClaudeFailure =
	| 'signed-out'
	| 'usage-limit'
	| 'unknown-model'
	| 'unknown-session'
	| 'dropped'
	| 'failed';

export class ClaudeError extends Error {
	failure: ClaudeFailure;
	constructor(failure: ClaudeFailure, details: string) {
		super(details);
		this.failure = failure;
	}
}

/** Logs an error of a job that uses Claude, and says what to tell the user. */
export function explainFailure(error: unknown) {
	if (!(error instanceof ClaudeError)) {
		console.error(describeError(error));
		return 'Something went wrong. Try again.';
	}
	console.error(`Claude: ${error.failure}: ${error.message}`);
	switch (error.failure) {
		case 'signed-out':
			return CLAUDE_SIGNED_OUT;
		case 'usage-limit':
			return 'The Claude usage limit has been reached. Try again later.';
		case 'unknown-model':
			return 'Claude does not know the chosen model. Change it in Settings.';
		default:
			return 'Claude did not answer. Try again.';
	}
}

const TIMEOUT = 3 * 60_000;
/** Each process takes a few hundred megabytes. */
const MAX_PROCESSES = 4;
const MAX_PER_USER = 2;
const PASSED_ON = [
	'PATH',
	'HOME',
	'USER',
	'LANG',
	'TMPDIR',
	'CLAUDE_CONFIG_DIR',
	'CLAUDE_CODE_OAUTH_TOKEN'
];

const FAILURES: Record<string, ClaudeFailure> = {
	authentication_failed: 'signed-out',
	oauth_org_not_allowed: 'signed-out',
	rate_limit: 'usage-limit',
	billing_error: 'usage-limit',
	model_not_found: 'unknown-model'
};

const running = new Set<ReturnType<typeof spawn>>();
let stopping = false;

/** When the account did not work, although Claude Code may think that it is signed in. */
let refusedAt = 0;
/** Only for a while, as it may work again without anybody telling the app. */
export const claudeRefused = () => Date.now() - refusedAt < 60_000;
export const forgetRefusal = () => void (refusedAt = 0);

type Turn = { request: ClaudeRequest; start: () => void; drop: (error: ClaudeError) => void };
const waiting: Turn[] = [];
/** What every running process is for. */
const active: ClaudeRequest[] = [];

/**
 * Starts whoever has the fewest processes running, and among equals who came first. What nobody waits
 * for comes after everything else, and never takes the last place of a user.
 */
function startNext() {
	if (active.length >= MAX_PROCESSES) return;
	const share = ({ request }: Turn) => active.filter(({ user }) => user === request.user).length;
	const mostOf = ({ request }: Turn) => (request.isAhead ? MAX_PER_USER - 1 : MAX_PER_USER);
	const rank = (turn: Turn) => share(turn) + (turn.request.isAhead ? MAX_PER_USER : 0);
	const [turn] = waiting.filter((turn) => share(turn) < mostOf(turn)).toSorted((a, b) => rank(a) - rank(b));
	if (!turn) return;
	waiting.splice(waiting.indexOf(turn), 1);
	active.push(turn.request);
	turn.start();
	startNext();
}

async function takeTurn(request: ClaudeRequest) {
	await new Promise<void>((start, drop) => {
		const turn = { request, start, drop };
		waiting.push(turn);
		request.signal?.addEventListener('abort', () => {
			const at = waiting.indexOf(turn);
			if (at < 0) return;
			waiting.splice(at, 1);
			drop(wasDropped());
		});
		startNext();
	});
	return () => {
		active.splice(active.indexOf(request), 1);
		startNext();
	};
}

/** What is being written, and the session it may leave behind. */
const writing = new Map<ReturnType<typeof spawn>, { request: ClaudeRequest; session?: string }>();
/** Ids of users and other things that are gone. */
const ended = new Set<string>();
const isOf = ({ user, belongsTo = [] }: Pick<ClaudeRequest, 'user' | 'belongsTo'>, id: string) =>
	user === id || belongsTo.includes(id);
const wasEnded = () => new ClaudeError('failed', 'What it was for is being deleted');
const wasDropped = () => new ClaudeError('dropped', 'Nobody wants it any more');

/**
 * Ends what Claude does for a user, or for something else by its id, and starts nothing for it any
 * more. Waits until it has ended, and returns the sessions that may be left.
 */
export async function endClaude(id: string) {
	ended.add(id);
	for (const turn of waiting.filter(({ request }) => isOf(request, id))) {
		waiting.splice(waiting.indexOf(turn), 1);
		turn.drop(wasEnded());
	}
	for (const one of prepared.values()) if (isOf(one.request, id)) one.end();
	const theirs = [...writing].filter(([, { request }]) => isOf(request, id));
	await Promise.all(
		theirs.map(async ([child]) => {
			const isOver = child.exitCode !== null || child.signalCode !== null || !child.pid;
			const over = isOver ? null : once(child, 'exit');
			child.kill('SIGKILL');
			await over;
		})
	);
	return theirs.flatMap(([, { session }]) => session ?? []);
}

/** For when it was not deleted after all. */
export const allowClaude = (id: string) => void ended.delete(id);

function environment() {
	const env: Record<string, string> = {
		CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
		DISABLE_AUTOUPDATER: '1',
		// Otherwise "@name" in a message is replaced with the contents of that file.
		CLAUDE_CODE_DISABLE_ATTACHMENTS: '1'
	};
	for (const name of PASSED_ON) {
		const value = process.env[name];
		if (value) env[name] = value;
	}
	return env;
}

/** Nobody continues it, now or later. */
const isSingle = ({ once, schema }: Unasked) => Boolean(once || schema);

/** Everything but the question. */
export type Unasked = Omit<ClaudeRequest, 'prompt'>;

function options(request: Unasked, newSession: string | undefined, isStream = Boolean(request.files)) {
	const { model, effort, system, session, resumeAt, schema, web } = request;
	const args = ['-p', '--output-format', 'stream-json', '--verbose', '--include-partial-messages'];
	if (isStream) args.push('--input-format', 'stream-json');
	args.push('--safe-mode', '--restricted', '--strict-mcp-config', '--disable-slash-commands');
	args.push('--permission-mode', 'dontAsk', '--permission-prompts', 'none');
	args.push(...(web ? ['--tools', 'WebSearch', '--allowedTools', 'WebSearch'] : ['--tools', '']));
	args.push('--model', model, '--effort', effort, '--system-prompt', system);
	if (isSingle(request)) args.push('--no-session-persistence');
	if (schema) args.push('--json-schema', JSON.stringify(schema));
	if (session) args.push('--resume', session, ...(resumeAt ? ['--resume-session-at', resumeAt] : []));
	else if (newSession) args.push('--session-id', newSession);
	return args;
}

function input({ prompt, files = [] }: ClaudeRequest, isStream: boolean) {
	// A leading tag keeps a message that starts with "/" from being taken for a command.
	const text = `<message>\n${prompt}\n</message>`;
	if (!isStream) return text;
	const content = files.map(({ type, data }) => ({
		type: type === 'application/pdf' ? 'document' : 'image',
		source: { type: 'base64', media_type: type, data: Buffer.from(data).toString('base64') }
	}));
	const message = { role: 'user', content: [...content, { type: 'text', text }] };
	return `${JSON.stringify({ type: 'user', message })}\n`;
}

export async function askClaude(request: ClaudeRequest): Promise<ClaudeAnswer> {
	const check = () => {
		if ([...ended].some((id) => isOf(request, id))) throw wasEnded();
		if (request.signal?.aborted) throw wasDropped();
	};
	check();
	const done = await takeTurn(request);
	try {
		check();
		return await run(request);
	} finally {
		done();
	}
}

/** Empty. Claude Code keeps the sessions of each directory apart, by its path. */
function workingDirectory() {
	const path = join(tmpdir(), 'tonguetied-claude');
	mkdirSync(path, { recursive: true });
	return realpathSync(path);
}

const SESSION = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.jsonl$/;

/**
 * Deletes sessions, whose files Claude Code would keep for good. Lessons go on without theirs, from
 * the saved messages. Only touches what the app has started.
 */
export async function deleteSessions(isOver: (session: { id: string; usedAt: Date }) => boolean) {
	const home = process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude');
	const folder = join(home, 'projects', workingDirectory().replace(/[^a-zA-Z0-9]/g, '-'));
	const names = await readdir(folder).catch(() => []);
	for (const name of names.filter((name) => SESSION.test(name))) {
		const file = join(folder, name);
		// One may be gone in the meantime.
		const usedAt = (await stat(file).catch(() => null))?.mtime;
		if (usedAt && isOver({ id: name.slice(0, -'.jsonl'.length), usedAt })) await rm(file, { force: true });
	}
}

/** Runs Claude Code in an empty directory, until it ends or the app does. */
export function startClaude(args: string[], env: Record<string, string> = {}) {
	if (stopping) throw new ClaudeError('failed', 'The app is stopping');
	const child = spawn(process.env.CLAUDE_BIN || 'claude', args, {
		cwd: workingDirectory(),
		env: { ...environment(), ...env },
		stdio: ['pipe', 'pipe', 'pipe']
	});
	running.add(child);
	child.on('error', () => running.delete(child));
	child.on('close', () => running.delete(child));
	return child;
}

function begin(request: Unasked, isStream?: boolean) {
	// Known from the start, as its file is there before the answer is.
	const newSession = request.session || isSingle(request) ? undefined : randomUUID();
	const child = startClaude(options(request, newSession, isStream), {
		// A lesson keeps what it has read for an hour, at twice the price, because people take their time
		// to answer. Where nobody goes on, that would be paid for nothing.
		...(isSingle(request) && { DISABLE_PROMPT_CACHING: '1' }),
		...(request.thinks === false && { MAX_THINKING_TOKENS: '0' })
	});
	return { child, newSession };
}

type Prepared = ReturnType<typeof begin> & { request: Unasked; end: () => void; take: () => void };
/** Processes that have started and wait for what is asked, by everything else about the request. */
const prepared = new Map<string, Prepared>();
/** Each takes as much memory as one that works, about 200 MB. Whoever talks needs up to two. */
const MAX_PREPARED = 3;
const PREPARED_FOR = 2 * 60_000;
function nameOf(request: Unasked) {
	// A session keeps its instructions, and what they say about somebody may have changed since.
	const system = request.session ? '' : request.system;
	return JSON.stringify([request.user, request.thinks, options({ ...request, system }, undefined, true)]);
}

/**
 * Starts Claude Code before anybody knows what it will be asked, as that alone takes a second or two.
 * Only a request that is the same in everything else gets it, and otherwise nobody notices.
 */
export function prepareClaude(request: Unasked) {
	const name = nameOf(request);
	if (stopping || prepared.has(name) || [...ended].some((id) => isOf(request, id))) return;
	for (const oldest of [...prepared.values()].slice(0, 1 - MAX_PREPARED)) oldest.end();
	const { child, newSession } = begin(request, true);
	const take = () => {
		clearTimeout(timer);
		if (prepared.get(name)?.child === child) prepared.delete(name);
	};
	const end = () => {
		take();
		child.kill('SIGKILL');
	};
	const timer = setTimeout(end, PREPARED_FOR).unref();
	child.once('error', take).once('exit', take);
	prepared.set(name, { child, newSession, request, take, end });
}

function takePrepared(request: ClaudeRequest) {
	const ready = prepared.get(nameOf(request));
	ready?.take();
	// The others know the session as it was before this.
	const { session, belongsTo = [] } = request;
	const isSame = (other: Unasked) =>
		(session && other.session === session) || (belongsTo.length && String(other.belongsTo) === String(belongsTo));
	for (const other of prepared.values()) if (isSame(other.request)) other.end();
	return ready;
}

async function run(request: ClaudeRequest): Promise<ClaudeAnswer> {
	const ready = takePrepared(request);
	const { child, newSession } = ready ?? begin(request);
	writing.set(child, { request, session: request.session ?? newSession });
	const kill = () => child.kill('SIGKILL');
	const timer = setTimeout(kill, request.timeout ?? TIMEOUT);
	request.signal?.addEventListener('abort', kill);

	let errors = '';
	child.stderr.on('data', (chunk) => (errors = (errors + chunk).slice(-2000)));
	const closed = new Promise<string>((resolve) => {
		child.on('error', (error) => resolve(error.message));
		child.on('close', (code, signal) => resolve(`exit ${code ?? signal}`));
	});
	// It may exit before reading everything; the exit itself is reported below.
	child.stdin.on('error', () => {});
	child.stdin.end(input(request, Boolean(ready || request.files)));
	if (request.mayComeAgain) prepareClaude(request);

	/** Of each message, as far as it has been told. All of it comes with the result, if there is one. */
	const soFar: Usage[] = [];
	let isTracked = false;
	const searches: unknown[] = [];
	let hasSearched = false;
	try {
		let text = '';
		let at = '';
		let failure: ClaudeFailure | undefined;
		let answer: ClaudeAnswer | undefined;
		for await (const line of createInterface({ input: child.stdout })) {
			const event = parse(line);
			if (event?.type === 'stream_event') {
				if (event.event?.type === 'message_start') {
					text = '';
					soFar.push(event.event.message?.usage ?? {});
				} else if (event.event?.usage) soFar.push({ ...soFar.pop(), ...event.event.usage });
				if (event.event?.content_block?.name === 'WebSearch') {
					hasSearched = true;
					request.onSearch?.();
				}
				if (event.event?.delta?.type !== 'text_delta') continue;
				text += event.event.delta.text;
				request.onText?.(inOneAlphabet(text));
			} else if (event?.type === 'user') {
				hasSearched = true;
				searches.push(event.tool_use_result);
			} else if (event?.type === 'assistant') {
				at = event.uuid ?? at;
				if (event.error) failure = FAILURES[event.error] ?? 'failed';
			} else if (event?.type === 'result') {
				isTracked = Boolean(event.usage);
				if (event.usage) track(request, addUp(usagesIn(event)));
				if (event.is_error) errors = event.errors?.join(' ') || event.result || errors;
				else
					answer = {
						text: inOneAlphabet(event.result ?? ''),
						data: event.structured_output && JSON.parse(inOneAlphabet(JSON.stringify(event.structured_output))),
						session: event.session_id,
						at,
						sources: sourcesOf(searches, event.result ?? ''),
						hasSearched
					};
			}
		}
		const ending = await closed;
		if (request.signal?.aborted) throw wasDropped();
		if (answer) forgetRefusal();
		if (answer && (!request.schema || answer.data)) return answer;
		if (/No conversation found|No message found/.test(errors)) failure = 'unknown-session';
		if (failure === 'signed-out') refusedAt = Date.now();
		throw new ClaudeError(failure ?? 'failed', errors.trim() || ending);
	} finally {
		clearTimeout(timer);
		writing.delete(child);
		// It took too long, or the app is stopping.
		if (!isTracked && soFar.length) track(request, addUp(soFar));
	}
}

/** As the API counts, without what is not told. */
type Usage = {
	input_tokens?: number;
	cache_creation_input_tokens?: number;
	cache_read_input_tokens?: number;
	output_tokens?: number;
};

/** Of each model since the last answer, which counts what a search takes. The plain sum does not. */
function usagesIn(result: { usage: Usage; model_usage_since_last_result?: Record<string, ModelUsage> }): Usage[] {
	const models = Object.values(result.model_usage_since_last_result ?? {});
	if (!models.length) return [result.usage];
	return models.map((model) => ({
		input_tokens: model.inputTokens,
		cache_creation_input_tokens: model.cacheCreationInputTokens,
		cache_read_input_tokens: model.cacheReadInputTokens,
		output_tokens: model.outputTokens
	}));
}
type ModelUsage = {
	inputTokens?: number;
	cacheCreationInputTokens?: number;
	cacheReadInputTokens?: number;
	outputTokens?: number;
};

function addUp(messages: Usage[]): ClaudeUsage {
	const sum = (key: keyof Usage) => messages.reduce((total, usage) => total + (usage[key] ?? 0), 0);
	return {
		input: sum('input_tokens'),
		cacheWrites: sum('cache_creation_input_tokens'),
		cacheReads: sum('cache_read_input_tokens'),
		output: sum('output_tokens')
	};
}

function parse(line: string) {
	try {
		return JSON.parse(line);
	} catch {
		return null;
	}
}

/** Ends the running processes and starts no more. */
export function stopClaude() {
	stopping = true;
	for (const child of running) child.kill('SIGTERM');
}
