// Talking to the teacher instead of typing. It goes on from the page where a lesson begins to the
// lesson itself. What was said stays here until it has arrived.
import type { Take } from './recorder.ts';

/** What the server says to a recording. */
export type Answer = { lesson: string } | { problem: string; isEmpty?: boolean };

type Kept = { id: string; take: Take; lesson: string | null };

const PATIENCE = 90_000;

class Talk {
	/** Whether the teacher's answers are read aloud and the microphone takes the place of the field. */
	isOn = $state(false);
	isSending = $state(false);
	/** What has not arrived yet. */
	kept = $state.raw<Kept | null>(null);
	/** Why not, or why there is no recording. */
	problem = $state('');

	/** Sends a recording, and keeps it if it does not arrive. Null then, otherwise the lesson it is in. */
	send(take: Take, lesson: string | null) {
		this.kept = { id: crypto.randomUUID(), take, lesson };
		return this.sendAgain();
	}

	/** The same as before, so the server knows it if it has come after all. */
	async sendAgain(): Promise<string | null> {
		const { kept } = this;
		if (!kept || this.isSending) return null;
		this.isSending = true;
		this.problem = '';
		const answer = await post(kept);
		this.isSending = false;
		if ('lesson' in answer) {
			this.kept = null;
			return answer.lesson;
		}
		if (answer.isEmpty) this.kept = null;
		this.problem = answer.problem;
		return null;
	}

	forget() {
		this.kept = null;
		this.problem = '';
	}
}

async function post({ id, take, lesson }: Kept): Promise<Answer> {
	const body = new FormData();
	body.set('take', id);
	body.set('lesson', lesson ?? '');
	body.set('recording', take.wav, 'take.wav');
	let response: Response;
	try {
		response = await fetch('/say', { method: 'POST', body, signal: AbortSignal.timeout(PATIENCE) });
	} catch {
		return { problem: 'There is no connection.' };
	}
	const answer = (await response.json().catch(() => null)) as Answer | { message?: string } | null;
	if (answer && ('lesson' in answer || 'problem' in answer)) return answer;
	return { problem: 'That did not work.' };
}

export const talk = new Talk();
