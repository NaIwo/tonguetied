// Has lines read by the service in `voice/`. It does one at a time, so the order is decided here.
import type { Spoken } from '../../speech.ts';
import { describeError } from '../log.ts';
import { partsOf } from './parts.ts';
import type { Kept } from './cache.ts';
import { asSound } from './sound.ts';

/** One line takes a few seconds, on a slow computer maybe a minute. */
const TIMEOUT = 120_000;
/** More of one person's taps are not waited for: only the latest ones still matter to them. */
const WAITING_MAX = 3;
const PREPARED_MAX = 500;
const CHECK_AGAIN = 10_000;

type Task = {
	key: string;
	line: Spoken;
	/** Who waits for it, and when they tapped. Nobody, for what is made ahead of time. */
	people: Map<string, number>;
	/** Made anyway, even if nobody waits for it any more. */
	isPrepared: boolean;
	sound: Promise<Kept>;
	start: () => void;
	drop: (reason: Error) => void;
};

const service = () => process.env.VOICE_URL ?? '';
export const hasLocalVoice = () => Boolean(service());

async function synthesise({ text, language, voice = 'woman' }: Spoken): Promise<Kept> {
	try {
		const response = await fetch(`${service()}/speak`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ text: partsOf(text, language).join('\n'), language, voice }),
			signal: AbortSignal.timeout(TIMEOUT)
		});
		if (response.ok) return { sound: asSound(Buffer.from(await response.arrayBuffer())), words: null };
		await response.body?.cancel();
		// It did not get anywhere with this line, and will not with the next one.
		if (response.status === 504) isHanging = true;
		throw new Error(`The voice service answered ${response.status}`);
	} catch (error) {
		if (error instanceof DOMException && error.name === 'TimeoutError') isHanging = true;
		if (isHanging) {
			isUp = false;
			checkedAt = Date.now();
		}
		throw error;
	}
}

const tasks = new Map<string, Task>();
const waiting: Task[] = [];
/** What is made ahead of time, first come first served. */
const prepared: Task[] = [];
/** When it was whose turn. Forgotten as soon as nobody waits. */
const turns = new Map<string, number>();
let turn = 0;
let isBusy = false;

/** The latest tap of one person comes first, but people take turns. */
function next() {
	const people = new Set(waiting.flatMap((task) => [...task.people.keys()]));
	if (!people.size) {
		turns.clear();
		return prepared.shift();
	}
	const [person = ''] = [...people].sort((a, b) => (turns.get(a) ?? 0) - (turns.get(b) ?? 0));
	const since = (task: Task) => task.people.get(person) ?? 0;
	const task = waiting.reduce((latest, one) => (since(one) > since(latest) ? one : latest));
	waiting.splice(waiting.indexOf(task), 1);
	for (const one of task.people.keys()) turns.set(one, ++turn);
	return task;
}

async function work() {
	if (isBusy) return;
	isBusy = true;
	for (let task; (task = next()); ) {
		task.start();
		await task.sound.catch(() => {});
		tasks.delete(task.key);
	}
	isBusy = false;
}

function addTask(key: string, line: Spoken, isPrepared: boolean, keep: Keep) {
	let start = () => {};
	let drop: Task['drop'] = () => {};
	const sound = new Promise<void>((resolve, reject) => {
		start = resolve;
		drop = reject;
	}).then(async () => {
		const sound = await synthesise(line);
		await keep(sound);
		return sound;
	});
	const task = { key, line, people: new Map(), isPrepared, sound, start, drop };
	tasks.set(key, task);
	return task;
}

/** Somebody does not wait for it any more. */
function leave(task: Task, userId: string) {
	task.people.delete(userId);
	if (task.people.size) return;
	waiting.splice(waiting.indexOf(task), 1);
	if (task.isPrepared) return void prepared.unshift(task);
	tasks.delete(task.key);
	task.drop(new Error('Something else was asked for since'));
}

type Keep = (kept: Kept) => Promise<unknown>;
type Line = { key: string; line: Spoken };
/** On the clock of `performance`: by the time a line gets here, others may have overtaken it. */
type Tapped = Line & { tappedAt: number };

/** Whether somebody or something waits for this line already. */
export const isInTheMaking = (key: string) => tasks.has(key);

/** Has a line read that somebody waits for. */
export function readNow(userId: string, { key, line, tappedAt }: Tapped, keep: Keep): Promise<Kept> {
	let task = tasks.get(key);
	if (!task) {
		task = addTask(key, line, false, keep);
		waiting.push(task);
	} else if (prepared.includes(task)) {
		prepared.splice(prepared.indexOf(task), 1);
		waiting.push(task);
	}
	if (waiting.includes(task)) {
		task.people.set(userId, tappedAt);
		const own = waiting
			.filter(({ people }) => people.has(userId))
			.sort((a, b) => (a.people.get(userId) ?? 0) - (b.people.get(userId) ?? 0));
		if (own.length > WAITING_MAX && own[0]) leave(own[0], userId);
	}
	void work();
	return task.sound;
}

/** Has a line read when there is nothing else to do. */
export function readLater({ key, line }: Line, keep: Keep) {
	if (tasks.has(key) || prepared.length >= PREPARED_MAX) return;
	const task = addTask(key, line, true, keep);
	task.sound.catch((error) => console.error(`Not prepared: ${describeError(error)}`));
	prepared.push(task);
	void work();
}

let isUp = false;
/** It took a line and never came back. Until it says that it is well, nobody waits for it. */
let isHanging = false;
let checkedAt = 0;

async function check() {
	checkedAt = Date.now();
	try {
		const response = await fetch(`${service()}/health`, { signal: AbortSignal.timeout(5000) });
		await response.body?.cancel();
		isUp = response.ok;
		if (isUp) isHanging = false;
	} catch {
		isUp = false;
	}
}

/** Whether the voices answered a moment ago. No page waits for them, so this may be a bit old. */
export function isLocalUp() {
	if (service() && Date.now() - checkedAt > CHECK_AGAIN) void check();
	return isUp;
}

/** Whether it makes sense to ask. Only after a line that has never come back it does not. */
export function isWorthAsking() {
	if (isHanging) isLocalUp();
	return hasLocalVoice() && !isHanging;
}
