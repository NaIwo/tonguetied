// Runs Claude Code without a window (`claude -p`), using whatever account it is signed in to.
// It is only used to write text: every tool is off, and it starts in an empty directory with an
// environment that contains none of the app's secrets.
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

export type ClaudeRequest = {
	model: string;
	effort: 'low' | 'medium' | 'high';
	/** Instructions. A resumed session keeps the ones it started with. */
	system: string;
	prompt: string;
	/** Continue this session. */
	session?: string | null;
	/** JSON Schema of the answer, which is then in `data`. */
	schema?: object;
	/** Called with all the text written so far. */
	onText?: (text: string) => void;
};
export type ClaudeAnswer = { text: string; data: unknown; session: string };

export type ClaudeFailure =
	| 'signed-out'
	| 'usage-limit'
	| 'unknown-model'
	| 'unknown-session'
	| 'failed';

export class ClaudeError extends Error {
	failure: ClaudeFailure;
	constructor(failure: ClaudeFailure, details: string) {
		super(details);
		this.failure = failure;
	}
}

const TIMEOUT = 3 * 60_000;
/** Each process takes a few hundred megabytes. */
const MAX_PROCESSES = 4;
const PASSED_ON = ['PATH', 'HOME', 'USER', 'LANG', 'TMPDIR', 'CLAUDE_CONFIG_DIR'];

const FAILURES: Record<string, ClaudeFailure> = {
	authentication_failed: 'signed-out',
	oauth_org_not_allowed: 'signed-out',
	rate_limit: 'usage-limit',
	billing_error: 'usage-limit',
	model_not_found: 'unknown-model'
};

const running = new Set<ReturnType<typeof spawn>>();
const waiting: (() => void)[] = [];
let busy = 0;
let stopping = false;

async function takeTurn() {
	if (busy < MAX_PROCESSES) busy++;
	// The process that finishes hands its place over, so `busy` stays the same.
	else await new Promise<void>((resolve) => waiting.push(resolve));
	return () => {
		const next = waiting.shift();
		if (next) next();
		else busy--;
	};
}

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

function options({ model, effort, system, session, schema }: ClaudeRequest) {
	const args = ['-p', '--output-format', 'stream-json', '--verbose', '--include-partial-messages'];
	args.push('--safe-mode', '--restricted', '--strict-mcp-config', '--disable-slash-commands');
	args.push('--permission-mode', 'dontAsk', '--permission-prompts', 'none', '--tools', '');
	args.push('--model', model, '--effort', effort, '--system-prompt', system);
	if (schema) args.push('--json-schema', JSON.stringify(schema));
	if (session) args.push('--resume', session);
	return args;
}

export async function askClaude(request: ClaudeRequest): Promise<ClaudeAnswer> {
	const done = await takeTurn();
	try {
		if (stopping) throw new ClaudeError('failed', 'The app is stopping');
		return await run(request);
	} finally {
		done();
	}
}

async function run(request: ClaudeRequest): Promise<ClaudeAnswer> {
	const cwd = join(tmpdir(), 'tonguetied-claude');
	await mkdir(cwd, { recursive: true });
	const child = spawn(process.env.CLAUDE_BIN || 'claude', options(request), {
		cwd,
		env: environment(),
		stdio: ['pipe', 'pipe', 'pipe']
	});
	running.add(child);
	const timer = setTimeout(() => child.kill('SIGKILL'), TIMEOUT);

	let errors = '';
	child.stderr.on('data', (chunk) => (errors = (errors + chunk).slice(-2000)));
	const closed = new Promise<string>((resolve) => {
		child.on('error', (error) => resolve(error.message));
		child.on('close', (code, signal) => resolve(`exit ${code ?? signal}`));
	});
	// It may exit before reading everything; the exit itself is reported below.
	child.stdin.on('error', () => {});
	// A leading tag keeps a message that starts with "/" from being taken for a command.
	child.stdin.end(`<message>\n${request.prompt}\n</message>`);

	try {
		let text = '';
		let failure: ClaudeFailure | undefined;
		let answer: ClaudeAnswer | undefined;
		for await (const line of createInterface({ input: child.stdout })) {
			const event = parse(line);
			if (event?.type === 'stream_event') {
				if (event.event?.type === 'message_start') text = '';
				if (event.event?.delta?.type !== 'text_delta') continue;
				text += event.event.delta.text;
				request.onText?.(text);
			} else if (event?.type === 'assistant' && event.error) {
				failure = FAILURES[event.error] ?? 'failed';
			} else if (event?.type === 'result') {
				if (event.is_error) errors = event.errors?.join(' ') || event.result || errors;
				else
					answer = {
						text: event.result ?? '',
						data: event.structured_output,
						session: event.session_id
					};
			}
		}
		const ending = await closed;
		if (answer && (!request.schema || answer.data)) return answer;
		if (/No conversation found/.test(errors)) failure = 'unknown-session';
		throw new ClaudeError(failure ?? 'failed', errors.trim() || ending);
	} finally {
		clearTimeout(timer);
		running.delete(child);
	}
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
