// Talking to the teacher instead of typing. What was said stays here, with its lesson, until it has
// arrived or they delete it.
import type { Take } from './recorder.ts';
import { player } from './voice.svelte.ts';

/** What the server says to a recording. */
export type Answer =
	/** The teacher is answering it, unless that is over already. */
	| { job: { id: string; kind: string } | null; text: string }
	/** They are likely to go on, or have said nothing that the teacher would stop for, or it was the teacher. */
	| { is: 'open' | 'nothing' | 'echo'; text: string }
	/** Sending it again is of no use if it `isFinal`. */
	| { problem: string; isFinal?: boolean };

/** Something said, or a part of it, see `Take` on the server. */
export type Said = {
	id: string;
	lesson: string;
	take: Take;
	part?: number;
	before?: string;
	/** They may go on. */
	isOpen?: boolean;
	heard?: string | null;
};

const PATIENCE = 90_000;

/** Something said that has not arrived yet. */
export class Unsent {
	readonly said: Said;
	isSending = $state(false);
	/** Why it has not arrived. */
	problem = $state('');
	constructor(said: Said) {
		this.said = said;
	}
}

class Talk {
	/** Whether they talk in the lesson that is open, or is about to be. */
	isOn = $state(false);
	/** Whoever opens the microphone wants to speak at once. Otherwise the teacher does. */
	first = $state<'teacher' | 'learner'>('teacher');
	/** For loud places: they tap when they begin to speak, and when they are done. */
	isByTap = $state(false);
	#unsent = $state.raw<Unsent[]>([]);

	/** Something was tapped to talk. Before that, browsers would neither play nor hear anything. */
	isTapped = $state(false);

	/**
	 * Call it right in the tap on whatever leads to a lesson in which they talk. That it does is said by
	 * `aloud` in the address: `/lessons/[lesson]?aloud`, or `/lessons?/start&aloud` for a new one.
	 */
	begin(first: 'teacher' | 'learner' = 'teacher') {
		player.unlock();
		this.isTapped = true;
		this.first = first;
		this.isOn = true;
	}

	/** What is to be sent or deleted before anything else can be said in this lesson. */
	unsentIn(lesson: string) {
		return this.#unsent.find(({ said }) => said.lesson === lesson) ?? null;
	}
	get hasUnsent() {
		return this.#unsent.length > 0;
	}

	/** Keeps something without sending it, and says why. */
	keep(said: Said, problem = '') {
		const one = new Unsent(said);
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
		const answer = await post(one.said);
		one.isSending = false;
		if (!('problem' in answer) || answer.isFinal) this.forget(one);
		else one.problem = answer.problem;
		return answer;
	}
}

export async function post({ id, lesson, take, part = 1, before = '', isOpen, heard }: Said): Promise<Answer> {
	const body = new FormData();
	body.set('take', id);
	body.set('lesson', lesson);
	body.set('part', String(part));
	body.set('before', before);
	if (isOpen) body.set('open', '');
	if (typeof heard === 'string') body.set('heard', heard);
	body.set('recording', take.wav, 'take.wav');
	let response: Response;
	try {
		response = await fetch('/say', { method: 'POST', body, signal: AbortSignal.timeout(PATIENCE) });
	} catch {
		return { problem: 'There is no connection.' };
	}
	if (response.redirected) return { problem: 'You are not logged in any more.' };
	const answer = (await response.json().catch(() => null)) as Answer | { message?: string } | null;
	if (answer && ('job' in answer || 'is' in answer || 'problem' in answer)) return answer;
	return { problem: 'That did not work.' };
}

export const talk = new Talk();
