// Tells from how loud it is whether somebody is speaking, has paused or has not said anything yet, so
// that a conversation can go on without a tap. Learners stop to think, so it waits longer than people do.

/** All of them in milliseconds. After this long without a sound, they are done. */
export const PAUSE = 2000;
/** From here on it shows that it is about to be sent. */
export const HINT = 600;
/** Nobody has said anything for so long that nobody will. */
export const SILENCE = 15_000;

/** Shorter than a word: a click, or something put on the table. */
const NOISE = 120;
/** How far back the quietest moment is looked for: there is one between any two words. */
const MEMORY = 3000;
/** Louder than the quietest moment by this much, as `levelOf` counts it: about 8 decibels. */
const ABOVE = 0.16;
/** A room is never quieter than this. */
const FLOOR = 0.12;

export class Listener {
	#began = -1;
	#at = 0;
	/** How loud it was, and when, over the last while. */
	#levels: { at: number; level: number }[] = [];
	/** Since when there has been a sound, or -1. */
	#soundSince = -1;
	#lastSound = 0;
	hasSpoken = false;

	/** Takes how loud it is now, from 0 to 1. The time comes from any clock that only goes forward. */
	hear(level: number, now: number) {
		if (this.#began < 0) this.#began = this.#lastSound = now;
		this.#at = now;
		// Nothing at all is a microphone that has not begun yet, and no quiet room.
		if (level > 0) this.#levels.push({ at: now, level });
		while (now - (this.#levels[0]?.at ?? now) > MEMORY) this.#levels.shift();
		// What always hums is not somebody who speaks.
		const quietest = Math.max(FLOOR, Math.min(...this.#levels.map(({ level }) => level)));
		if (level < quietest + ABOVE) {
			this.#soundSince = -1;
			return;
		}
		if (this.#soundSince < 0) this.#soundSince = now;
		// Once they are speaking, every sound may be the next word.
		if (!this.hasSpoken && now - this.#soundSince < NOISE) return;
		this.hasSpoken = true;
		this.#lastSound = now;
	}

	/** How much of the pause is over: from 0, when it begins to show, to 1. */
	get pause() {
		if (!this.hasSpoken) return 0;
		return Math.max(0, Math.min(1, (this.#at - this.#lastSound - HINT) / (PAUSE - HINT)));
	}
	/** Nobody has said anything, and nobody will. */
	get isLeft() {
		return !this.hasSpoken && this.#at - this.#began >= SILENCE;
	}
}
