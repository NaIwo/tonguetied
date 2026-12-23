// Talking to the teacher instead of typing. What was said stays here, with its lesson, until it has
// arrived or they delete it.
import type { Take } from './recorder.ts';
import { player } from './voice.svelte.ts';

/** What the server says to a recording. Sending it again is of no use if it `isFinal`. */
export type Answer =
	/** The teacher is answering it, unless that is over already. */
	{ job: { id: string; kind: string } | null } | { problem: string; isFinal?: boolean };

const PATIENCE = 90_000;

/** Something said that has not arrived yet. */
export class Unsent {
	readonly id = crypto.randomUUID();
	readonly take: Take;
	readonly lesson: string;
	isSending = $state(false);
	/** Why it has not arrived. */
	problem = $state('');
	constructor(take: Take, lesson: string) {
		this.take = take;
		this.lesson = lesson;
	}
}

/** Whether the microphone opens by itself, in this browser. */
const HANDS_FREE = 'hands-free';

class Talk {
	/** Whether they talk in the lesson that is open, or is about to be. */
	isOn = $state(false);
	/** Whoever opens the microphone wants to speak at once. Otherwise the teacher does. */
	first = $state<'teacher' | 'learner'>('teacher');
	#isHandsFree = $state(false);
	#unsent = $state.raw<Unsent[]>([]);

	/** It has begun, but its lesson may not be there yet. */
	#begunAt = 0;
	get isAboutToBegin() {
		return Date.now() - this.#begunAt < 1000;
	}

	/** Call it right in a tap: without one, phones would play nothing. */
	begin(first: 'teacher' | 'learner' = 'teacher') {
		player.unlock();
		this.first = first;
		this.#begunAt = Date.now();
		this.isOn = true;
	}

	get isHandsFree() {
		return this.#isHandsFree;
	}
	set isHandsFree(isOn: boolean) {
		this.#isHandsFree = isOn;
		try {
			if (isOn) localStorage.setItem(HANDS_FREE, 'yes');
			else localStorage.removeItem(HANDS_FREE);
		} catch {
			// Then it holds until the page is closed.
		}
	}
	/** Only in a browser. */
	recall() {
		try {
			this.#isHandsFree = localStorage.getItem(HANDS_FREE) === 'yes';
		} catch {
			// It is off, as for everybody who has not switched it on.
		}
	}

	/** What is to be sent or deleted before anything else can be said in this lesson. */
	unsentIn(lesson: string) {
		return this.#unsent.find((one) => one.lesson === lesson) ?? null;
	}
	get hasUnsent() {
		return this.#unsent.length > 0;
	}

	/** Keeps something without sending it, and says why. */
	keep(take: Take, lesson: string, problem = '') {
		const one = new Unsent(take, lesson);
		one.problem = problem;
		this.#unsent = [...this.#unsent, one];
		return one;
	}
	forget(one: Unsent) {
		this.#unsent = this.#unsent.filter((other) => other !== one);
	}

	/** Every time the same, so the server knows it if it has come after all. Waits for `when`. */
	async send(one: Unsent, when?: Promise<unknown>): Promise<Answer> {
		one.isSending = true;
		one.problem = '';
		await when;
		const answer = await post(one);
		one.isSending = false;
		if ('job' in answer || answer.isFinal) this.forget(one);
		else one.problem = answer.problem;
		return answer;
	}
}

async function post({ id, take, lesson }: Unsent): Promise<Answer> {
	const body = new FormData();
	body.set('take', id);
	body.set('lesson', lesson);
	body.set('recording', take.wav, 'take.wav');
	let response: Response;
	try {
		response = await fetch('/say', { method: 'POST', body, signal: AbortSignal.timeout(PATIENCE) });
	} catch {
		return { problem: 'There is no connection.' };
	}
	if (response.redirected) return { problem: 'You are not logged in any more.' };
	const answer = (await response.json().catch(() => null)) as Answer | { message?: string } | null;
	if (answer && ('job' in answer || 'problem' in answer)) return answer;
	return { problem: 'That did not work.' };
}

export const talk = new Talk();
