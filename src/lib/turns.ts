// Whose turn it is in a conversation, told from the sound of the room alone: when somebody begins to
// speak, when they may be done, when they surely are, and when nobody is there any more. Whether what they
// have said sounds finished is up to whoever has read it, see `isFinished`.
import type { Level } from './levels.ts';
import { MOMENT, type Moment } from './moment.ts';

export type Happening =
	/** Somebody speaks. */
	| 'begun'
	/** They have stopped, and may be done. */
	| 'paused'
	/** They were not. */
	| 'resumed'
	/** They have been silent for as long as anybody would wait. */
	| 'over'
	/** Nobody has said anything for so long that nobody will. */
	| 'gone';

/** What the teacher does. Before the first sound there is nothing to interrupt. */
export type Teacher = 'speaking' | 'busy' | 'silent';

type Patience = {
	/**
	 * How long a pause is after which what they have said is looked at. All in milliseconds. Nobody is cut off
	 * by it: until an answer is heard it takes much longer, and whoever goes on by then takes it back.
	 */
	pause: number;
	/** How long they are waited for when it does not sound finished. */
	over: number;
};
/** Longer than between two words of somebody who speaks. Beginners look for every other word. */
export const PATIENCE: Record<Level, Patience> = {
	A1: { pause: 350, over: 2000 },
	A2: { pause: 350, over: 1800 },
	B1: { pause: 320, over: 1600 },
	B2: { pause: 300, over: 1400 },
	C1: { pause: 300, over: 1200 },
	C2: { pause: 300, over: 1200 }
};
export const GONE = 40_000;

/** How far back the quietest moment is looked for: there is one between any two words. */
const ROOM = 3000;
/** Louder than that by this much, as `levelOf` counts it: about 8 decibels. */
const ABOVE = 0.16;
/** A room is never quieter than this. */
const FLOOR = 0.12;
/** Words end in sounds without a voice, but no word goes on like that for longer. */
const ENDING = 240;

/** So many of the last moments have to have a voice in them. */
type Evidence = { of: number; needed: number };
/** A "sí" is enough, and a door is not. */
const WORD: Evidence = { of: 7, needed: 3 };
/** They have been speaking already. */
const NEXT_WORD: Evidence = { of: 6, needed: 3 };
/** To stop the teacher takes more than a cough, an "mhm" or a laugh, which is mostly breath. */
const INTERRUPTION: Evidence = { of: 18, needed: 11 };

/** The teacher may come back through the microphone. So much of that is remembered, in moments. */
const ECHO = 125;
/** The first second and a half, until it is known how loud that is, and browsers have learned to take it out. */
const UNKNOWN = 38;
/** They have to be louder by so much. */
const ABOVE_ECHO = 0.1;

/** Somebody who laughs has a voice for a moment at a time, and in most words it lasts for longer. */
const SYLLABLE = 4;

type Heard = Moment & { at: number };

export class Turns {
	readonly #patience: Patience;
	#state: 'silent' | 'speaking' | 'paused' = 'silent';
	/** Of the last while. */
	#heard: Heard[] = [];
	/** How loud it was while the teacher spoke. */
	#echo: number[] = [];
	/** The same for what may have been them. */
	#doubtful: number[] = [];
	#lastVoice = -Infinity;
	#lastSound = 0;
	/** Since when it has been up to them to say something. */
	#waitsSince = -1;

	constructor(level: Level) {
		this.#patience = PATIENCE[level];
	}

	get state() {
		return this.#state;
	}
	/** Somebody may be about to interrupt. */
	isSuspected = false;
	/** There was more than a laugh or a cough in what they are saying. */
	hasWords = false;

	/** It was the teacher all along, who is louder than anybody knew. */
	mistake() {
		this.#learn();
		this.settle();
	}
	/** What they may have said themselves only counts as an echo up to a certain level. */
	#learn(most = 1) {
		const levels = this.#doubtful.map((level) => Math.min(level, most));
		this.#echo = [...this.#echo, ...levels].slice(-ECHO);
		this.#doubtful = [];
	}

	/** What they have said is over and done with. */
	settle() {
		this.#state = 'silent';
		this.#doubtful = [];
		this.#waitsSince = -1;
		// Nothing of it is the beginning of something new.
		for (const one of this.#heard) one.hasVoice = false;
	}

	/** Takes what has just been heard. The time comes from any clock that only goes forward. */
	hear(moment: Moment, now: number, teacher: Teacher): Happening | null {
		// Nothing at all is a microphone that has not begun yet, and no quiet room.
		if (this.#heard.length || moment.level) this.#heard.push({ ...moment, at: now });
		while (now - (this.#heard[0]?.at ?? now) > ROOM) this.#heard.shift();
		const isAlone = teacher !== 'speaking';
		if (!isAlone) {
			if (this.#state !== 'silent') this.settle();
			this.#doubtful.push(moment.level);
		}
		const loud = this.#loud(isAlone);
		this.isSuspected = !isAlone && this.#echo.length >= UNKNOWN && this.#says(WORD, loud);
		if (!isAlone && !this.isSuspected) this.#learn(this.#echo.length < UNKNOWN ? 1 : loud);

		if (this.#state === 'silent') return this.#listen(now, teacher, loud);

		this.hasWords ||= this.#hasSyllable(SYLLABLE, loud);
		if (moment.level >= loud) {
			if (moment.hasVoice) this.#lastVoice = now;
			if (now - this.#lastVoice <= ENDING) this.#lastSound = now;
		}
		const silence = now - this.#lastSound;
		if (this.#state === 'speaking') {
			if (silence < this.#patience.pause) return null;
			this.#state = 'paused';
			return 'paused';
		}
		if (this.#says(NEXT_WORD, loud)) {
			this.#state = 'speaking';
			this.#lastVoice = this.#lastSound = now;
			return 'resumed';
		}
		if (silence < this.#patience.over) return null;
		this.settle();
		return 'over';
	}

	#listen(now: number, teacher: Teacher, loud: number): Happening | null {
		if (teacher !== 'silent') this.#waitsSince = -1;
		else if (this.#waitsSince < 0) this.#waitsSince = now;
		if (teacher === 'speaking' && !this.isSuspected) return null;
		if (this.#says(teacher === 'speaking' ? INTERRUPTION : WORD, loud)) {
			this.isSuspected = false;
			this.hasWords = this.#hasSyllable(INTERRUPTION.of, loud);
			this.#state = 'speaking';
			this.#lastVoice = this.#lastSound = now;
			return 'begun';
		}
		if (teacher !== 'silent' || now - this.#waitsSince < GONE) return null;
		this.#waitsSince = now;
		return 'gone';
	}

	/** How loud somebody has to be to count. What always hums does not speak, and neither does an echo. */
	#loud(isAlone: boolean) {
		const room = Math.max(FLOOR, Math.min(...this.#heard.map(({ level }) => level))) + ABOVE;
		if (isAlone) return room;
		// Nearly the loudest: once in a while somebody says "mhm" in between.
		const echo = this.#echo.toSorted((a, b) => a - b)[Math.floor(this.#echo.length * 0.9)] ?? 0;
		return Math.max(room, echo + ABOVE_ECHO);
	}

	/** Whether there was one in so many of the last moments. */
	#hasSyllable(of: number, loud: number) {
		let voiced = 0;
		return this.#heard.slice(-of).some(({ level, hasVoice }) => {
			voiced = hasVoice && level >= loud ? voiced + 1 : 0;
			return voiced >= SYLLABLE;
		});
	}

	#says({ of, needed }: Evidence, loud: number) {
		return this.#heard.slice(-of).filter(({ level, hasVoice }) => hasVoice && level >= loud).length >= needed;
	}
}

/** How long before it is noticed somebody may have begun to speak, in seconds. */
export const beganBefore = (teacher: Teacher) => (teacher === 'speaking' ? INTERRUPTION.of * MOMENT + 0.24 : 1.2);
