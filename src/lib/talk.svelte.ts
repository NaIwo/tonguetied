// Talking to the teacher instead of typing. It goes on from the page where a lesson begins to the
// lesson itself. What was said stays here, with its lesson, until it has arrived or they delete it.
import type { Take } from './recorder.ts';

/** What the server says to a recording. Sending it again is of no use if it `isFinal`. */
export type Answer = { lesson: string } | { problem: string; isFinal?: boolean };

const PATIENCE = 90_000;

/** Something said that has not arrived yet. */
export class Unsent {
	readonly id = crypto.randomUUID();
	readonly take: Take;
	/** Null for a new one. */
	readonly lesson: string | null;
	/** Whether a new lesson will do if that one is gone. */
	readonly canBegin: boolean;
	isSending = $state(false);
	/** Why it has not arrived. */
	problem = $state('');
	constructor(take: Take, lesson: string | null, canBegin: boolean) {
		this.take = take;
		this.lesson = lesson;
		this.canBegin = canBegin;
	}
}

class Talk {
	/** Whether the teacher's answers are read aloud and the microphone takes the place of the field. */
	isOn = $state(false);
	#unsent = $state.raw<Unsent[]>([]);

	/** What is to be sent or deleted before anything else can be said in this lesson. */
	unsentIn(lesson: string | null) {
		return this.#unsent.find((one) => one.lesson === lesson) ?? null;
	}
	get hasUnsent() {
		return this.#unsent.length > 0;
	}

	/** Keeps something without sending it, and says why. */
	keep(take: Take, lesson: string | null, problem = '', canBegin = false) {
		const one = new Unsent(take, lesson, canBegin);
		one.problem = problem;
		this.#unsent = [...this.#unsent, one];
		return one;
	}
	forget(one: Unsent) {
		this.#unsent = this.#unsent.filter((other) => other !== one);
	}

	/** Every time the same, so the server knows it if it has come after all. */
	async send(one: Unsent): Promise<Answer> {
		one.isSending = true;
		one.problem = '';
		const answer = await post(one);
		one.isSending = false;
		if ('lesson' in answer || answer.isFinal) this.forget(one);
		else one.problem = answer.problem;
		return answer;
	}
}

async function post({ id, take, lesson, canBegin }: Unsent): Promise<Answer> {
	const body = new FormData();
	body.set('take', id);
	body.set('lesson', lesson ?? '');
	if (canBegin) body.set('begins', 'on');
	body.set('recording', take.wav, 'take.wav');
	let response: Response;
	try {
		response = await fetch('/say', { method: 'POST', body, signal: AbortSignal.timeout(PATIENCE) });
	} catch {
		return { problem: 'There is no connection.' };
	}
	if (response.redirected) return { problem: 'You are not logged in any more.' };
	const answer = (await response.json().catch(() => null)) as Answer | { message?: string } | null;
	if (answer && ('lesson' in answer || 'problem' in answer)) return answer;
	return { problem: 'That did not work.' };
}

export const talk = new Talk();
