// Signs Claude Code in from a page of the app. `claude auth login` prints an address, and waits for
// the code that the person gets there. There is one Claude account for the whole app, so there is
// also only one attempt at a time.
import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { claudeRefused, deleteSessions, forgetRefusal, startClaude } from './claude.ts';

const ADDRESS_WAIT = 20_000;
const CODE_WAIT = 45_000;
/** How long somebody can take to sign in on the other page. */
const ATTEMPT_LASTS = 15 * 60_000;
const OUTPUT_MAX = 20_000;

type Attempt = {
	/** Tells the page of this attempt from one that was left open in another tab. */
	id: string;
	child: ChildProcessWithoutNullStreams;
	address: string;
	/** What it has printed since it was last asked something. Never logged: it has the address. */
	output: string;
	exit: number | null;
	changed: () => void;
};
let attempt: Attempt | null = null;

export type Connection =
	/** `token`: with the one in the environment, which goes before any other sign-in. */
	| { state: 'connected' | 'refused'; token: boolean }
	| { state: 'signed-out'; token: false };

const CHECK_LASTS = 30_000;
let check: { isSignedIn: Promise<boolean>; at: number } | null = null;
/** What the last check found, for when one fails, such as on a computer that is too busy. */
let wasSignedIn = true;

/** Whether Claude Code has an account to use, as far as it can tell without trying. */
export async function getConnection(): Promise<Connection> {
	const token = Boolean(process.env.CLAUDE_CODE_OAUTH_TOKEN);
	// Many pages ask, and every answer takes a process.
	if (!check) check = { isSignedIn: checkAccount(), at: Date.now() };
	else if (Date.now() - check.at > CHECK_LASTS) {
		// Nobody waits for it: on a busy computer it takes seconds, and it is nearly always the same.
		const old = check;
		old.at = Date.now();
		void checkAccount().then((isSignedIn) => (old.isSignedIn = Promise.resolve(isSignedIn)));
	}
	if (!(await check.isSignedIn)) return { state: 'signed-out', token: false };
	return { state: claudeRefused() ? 'refused' : 'connected', token };
}

export function forgetConnection() {
	check = null;
	wasSignedIn = true;
}

async function checkAccount() {
	const child = startClaude(['auth', 'status']);
	child.stdin.end();
	let output = '';
	child.stdout.on('data', (chunk) => (output = (output + chunk).slice(-OUTPUT_MAX)));
	const timer = setTimeout(() => child.kill('SIGKILL'), ADDRESS_WAIT);
	const isMissing = await new Promise<boolean>((resolve) => {
		child.on('error', () => resolve(true));
		child.on('close', () => resolve(false));
	});
	clearTimeout(timer);
	if (isMissing) return false;
	const found = /"loggedIn":\s*(true|false)/.exec(output)?.[1];
	if (found) wasSignedIn = found === 'true';
	return wasSignedIn;
}

/**
 * Whether signing out leaves the app without an account. Without a folder of its own, Claude Code is
 * the one that somebody uses on this computer, and a token stays in the environment.
 */
export const canSignOut = () =>
	Boolean(process.env.CLAUDE_CONFIG_DIR) && !process.env.CLAUDE_CODE_OAUTH_TOKEN;

/** Leaves nothing of the account and of what was said with it. */
export async function signOut() {
	const folder = process.env.CLAUDE_CONFIG_DIR;
	if (!folder) return;
	cancelLogin();
	const child = startClaude(['auth', 'logout']);
	child.stdin.end();
	let output = '';
	child.stdout.on('data', (chunk) => (output = (output + chunk).slice(-OUTPUT_MAX)));
	child.stderr.resume();
	const timer = setTimeout(() => child.kill('SIGKILL'), ADDRESS_WAIT);
	const code = await new Promise<number | null>((resolve) => {
		child.on('error', () => resolve(null));
		child.on('close', resolve);
	});
	clearTimeout(timer);
	if (code !== 0) console.error(`Claude sign-out: exit ${code}`);
	else if (/didn.t confirm/i.test(output))
		console.error('Claude sign-out: not confirmed. End it at https://claude.ai/settings/claude-code');
	// The first is gone already, unless Claude Code could not do it. The others say whose it was.
	for (const name of ['.credentials.json', '.claude.json', 'backups'])
		await rm(join(folder, name), { recursive: true, force: true });
	await deleteSessions(() => true);
	forgetRefusal();
	forgetConnection();
}

/** Where to sign in, while an attempt is going on. */
export const getAttempt = () =>
	attempt?.address ? { id: attempt.id, address: attempt.address } : null;

function readAddress(output: string) {
	const found = /https:\/\/\S+/.exec(output)?.[0];
	if (!found || !URL.canParse(found)) return null;
	const { hostname, href } = new URL(found);
	return /(^|\.)(claude\.ai|claude\.com|anthropic\.com)$/.test(hostname) ? href : null;
}

/** Waits until `ready` says so after something was printed or the process has ended. */
async function until(current: Attempt, ready: () => boolean, wait: number) {
	const ends = Date.now() + wait;
	while (!ready() && current.exit === null && Date.now() < ends) {
		await new Promise<void>((resolve) => {
			const timer = setTimeout(resolve, ends - Date.now());
			current.changed = () => {
				clearTimeout(timer);
				resolve();
			};
		});
	}
}

export function cancelLogin() {
	attempt?.child.kill('SIGKILL');
	attempt = null;
}

/** Starts an attempt in place of any other. Returns whether there is an address to go to. */
export async function startLogin() {
	cancelLogin();
	const child = startClaude(['auth', 'login', '--claudeai']);
	const current: Attempt = { id: randomUUID(), child, address: '', output: '', exit: null, changed: () => {} };
	attempt = current;
	const read = (chunk: Buffer) => {
		current.output = (current.output + chunk.toString()).slice(-OUTPUT_MAX);
		current.changed();
	};
	child.stdout.on('data', read);
	child.stderr.on('data', read);
	child.stdin.on('error', () => {});
	const timer = setTimeout(() => child.kill('SIGKILL'), ATTEMPT_LASTS);
	const end = (code: number | null) => {
		clearTimeout(timer);
		current.exit ??= code ?? 1;
		current.changed();
	};
	child.on('error', () => end(1));
	child.on('close', (code) => {
		end(code);
		if (attempt === current) attempt = null;
	});

	// The address may come in pieces, so it is only read once its line has ended.
	const address = () => readAddress(/https:\/\/\S+(?=\s)/.exec(current.output)?.[0] ?? '');
	await until(current, () => Boolean(address()), ADDRESS_WAIT);
	current.address = address() ?? '';
	if (!current.address && attempt === current) cancelLogin();
	return Boolean(current.address);
}

/** Hands over the code. Returns what is wrong with it, or null when Claude is connected. */
export async function finishLogin(id: string, code: string) {
	const current = attempt;
	if (!current) return 'That took too long. Start again.';
	if (current.id !== id) return 'That page was out of date. Use the button here to get a new code.';
	const isIncomplete = () => /doesn.t look like/i.test(current.output);
	current.output = '';
	current.child.stdin.write(`${code}\n`);
	await until(current, isIncomplete, CODE_WAIT);
	if (current.exit === 0) {
		forgetRefusal();
		forgetConnection();
		return null;
	}
	if (current.exit === null && isIncomplete())
		return 'That is not the whole code. Copy all of it, with the # in the middle.';
	const isOver = current.exit !== null;
	const why = current.output.replaceAll(code, '…').replace(/https?:\/\/\S+/g, '…');
	console.error(`Claude sign-in: ${isOver ? `exit ${current.exit}` : 'no answer'}: ${why.trim().slice(-300)}`);
	if (attempt === current) cancelLogin();
	return isOver
		? 'That did not work. Start again to get a new code.'
		: 'Claude did not answer. Start again.';
}
