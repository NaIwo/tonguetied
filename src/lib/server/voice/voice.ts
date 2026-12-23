// Has lines read aloud by the service in `voice/`. It does one at a time, so the order is decided
// here. The app works without it: then a browser reads, or nobody.
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { speakable, type Spoken } from '../../speech.ts';
import { voiceLimit } from '../limits.ts';
import { describeError } from '../log.ts';
import { SoundCache } from './cache.ts';

/** Change it with anything in `voice/` that changes how a line sounds. */
const MODEL = 'supertonic-3-int8/1';
/** One line takes a few seconds, on a slow computer maybe a minute. */
const TIMEOUT = 120_000;
/** Nobody waits longer for a tap to be answered. The sound is still finished and kept. */
const PATIENCE = 20_000;
/** More of one person's taps are not waited for: only the latest ones still matter to them. */
const WAITING_MAX = 3;
const PREPARED_MAX = 500;

type Task = {
	key: string;
	line: Spoken;
	/** Null for what is made ahead of time. */
	userId: string | null;
	sound: Promise<Buffer>;
	start: () => void;
	drop: (reason: Error) => void;
};

const service = () => process.env.VOICE_URL ?? '';
let cache: SoundCache | undefined;
const sounds = () =>
	(cache ??= new SoundCache(process.env.VOICE_CACHE || join(tmpdir(), 'tonguetied-voice')));

export const keyOf = ({ text, language, voice = 'woman' }: Spoken) =>
	createHash('sha256').update(JSON.stringify([MODEL, language, voice, text])).digest('hex');

async function synthesise({ text, language, voice = 'woman' }: Spoken) {
	const response = await fetch(`${service()}/speak`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ text, language, voice }),
		signal: AbortSignal.timeout(TIMEOUT)
	});
	if (!response.ok) {
		await response.body?.cancel();
		throw new Error(`The voice service answered ${response.status}`);
	}
	return Buffer.from(await response.arrayBuffer());
}

const tasks = new Map<string, Task>();
/** What people wait for, latest last, and what is made ahead of time, first come first served. */
const waiting: Task[] = [];
const prepared: Task[] = [];
let isBusy = false;

/** What was asked for last comes first: whoever taps on does not wait for the line before any more. */
async function work() {
	if (isBusy) return;
	isBusy = true;
	for (let task; (task = waiting.pop() ?? prepared.shift()); ) {
		task.start();
		await task.sound.catch(() => {});
		tasks.delete(task.key);
	}
	isBusy = false;
}

function addTask(key: string, line: Spoken, userId: string | null) {
	let start = () => {};
	let drop: Task['drop'] = () => {};
	const sound = new Promise<void>((resolve, reject) => {
		start = resolve;
		drop = reject;
	}).then(async () => {
		const sound = await synthesise(line);
		await sounds()
			.write(key, sound)
			.catch((error) => console.error(`Sounds cannot be kept: ${describeError(error)}`));
		return sound;
	});
	const task = { key, line, userId, sound, start, drop };
	tasks.set(key, task);
	return task;
}

function giveUp(task: Task) {
	tasks.delete(task.key);
	task.drop(new Error('Something else was asked for since'));
}

/** `busy` when this person has asked for too much, `silent` when nobody can read it now. */
export type Unheard = 'busy' | 'silent';

/** The sound of a line somebody waits for, as an MP3. The text has to be `speakable`. */
export async function soundOf(userId: string, line: Spoken): Promise<Buffer | Unheard> {
	const key = keyOf(line);
	const kept = await sounds().read(key);
	if (kept) return kept;
	if (!service()) return 'silent';

	let task = tasks.get(key);
	if (!task) {
		if (!voiceLimit.hit(userId)) return 'busy';
		task = addTask(key, line, userId);
		waiting.push(task);
		const own = waiting.filter((one) => one.userId === userId);
		if (own.length > WAITING_MAX && own[0]) {
			waiting.splice(waiting.indexOf(own[0]), 1);
			giveUp(own[0]);
		}
	} else if (prepared.includes(task)) {
		prepared.splice(prepared.indexOf(task), 1);
		task.userId = userId;
		waiting.push(task);
	}
	void work();

	let timer: ReturnType<typeof setTimeout> | undefined;
	const late = new Promise<Unheard>((resolve) => {
		timer = setTimeout(resolve, PATIENCE, 'silent');
	});
	return Promise.race([task.sound, late])
		.catch((error): Unheard => {
			console.error(`Nothing to hear: ${describeError(error)}`);
			return 'silent';
		})
		.finally(() => clearTimeout(timer));
}

/** Has lines made before anybody asks for them, whenever there is nothing else to do. */
export async function prepareSounds(lines: Spoken[]) {
	if (!service()) return;
	for (const { text, ...line } of lines) {
		const spoken = { ...line, text: speakable(text) };
		const key = keyOf(spoken);
		if (!spoken.text || tasks.has(key) || prepared.length >= PREPARED_MAX) continue;
		if (await sounds().read(key)) continue;
		if (tasks.has(key)) continue;
		const task = addTask(key, spoken, null);
		task.sound.catch((error) => console.error(`Not prepared: ${describeError(error)}`));
		prepared.push(task);
	}
	void work();
}

let isUp = false;
let checkedAt = 0;
const CHECK_AGAIN = 10_000;

async function check() {
	checkedAt = Date.now();
	try {
		const response = await fetch(`${service()}/health`, { signal: AbortSignal.timeout(5000) });
		await response.body?.cancel();
		isUp = response.ok;
	} catch {
		isUp = false;
	}
}

/** Whether the voices answered a moment ago. No page waits for them, so this may be a bit old. */
export function isVoiceUp() {
	if (service() && Date.now() - checkedAt > CHECK_AGAIN) void check();
	return isUp;
}
