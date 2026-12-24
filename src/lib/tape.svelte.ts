// Plays lines one by one, with the one player of the app: a recording, or what the teacher says. It
// can start while the last lines are still being written.
import { heardOf } from '#lib/cut-off.ts';
import { SPEEDS, type Spoken } from '#lib/speech.ts';
import { player } from '#lib/voice.svelte.ts';

/** Within this time of its beginning, going back means the line before. In milliseconds. */
const JUST_STARTED = 1500;

export class Tape {
	/** Always the same array, as the player looks into it for the next line. */
	#lines: Spoken[] = [];
	/** The lines that are heard on their own: mostly one. */
	#some: Spoken[] = [];
	/** Which of all lines is the first of them. */
	#from = $state(0);
	#startedAt = 0;
	#isComplete = false;
	/** Whether the whole of it was playing a moment ago. */
	#wasOn = false;
	/** The last line they have got to, also when they hear it again from the beginning. */
	#reached = 0;

	/** Called when the last line is over, unless somebody has stopped it before. */
	onend = () => {};

	length = $state(0);
	/** The line that is on, or was last; it goes on from here. */
	at = $state(0);
	/** It has come to the end of what is written so far, and goes on as soon as there is more. */
	#isAhead = $state(false);
	/** One voice of the browser for everybody. */
	#isStandIn = $state(false);

	readonly #isWhole = $derived(player.lines === this.#lines);
	readonly #isOurs = $derived(this.#isWhole || (player.lines.length > 0 && player.lines === this.#some));
	readonly state = $derived(this.#isAhead ? 'waiting' : this.#isOurs ? player.state : 'idle');
	readonly isOn = $derived(this.state === 'playing' || this.state === 'waiting');
	/** Something of it was heard already. */
	hasBegun = $state(false);
	/** The line one hears now, or -1. */
	readonly current = $derived(this.isOn || this.state === 'paused' ? this.at : -1);

	/** Tells it what is written by now. */
	fill(lines: Spoken[], isComplete: boolean) {
		this.#isComplete = isComplete;
		for (const line of lines.slice(this.#lines.length)) this.#lines.push(this.#voiced(line));
		this.length = this.#lines.length;
		if (!this.#isAhead) return;
		if (this.at + 1 < this.length) this.#play(this.at + 1);
		else if (isComplete) {
			// What was heard last was the end, although nobody knew then.
			this.#isAhead = false;
			this.#end();
		}
	}

	/** Other lines take the place of these, as on the next page. Whoever is listening goes on there. */
	change(lines: Spoken[]) {
		const goesOn = this.isOn;
		this.stop();
		this.#isComplete = true;
		this.#lines.splice(0, Infinity, ...lines.map((line) => this.#voiced(line)));
		this.length = this.#lines.length;
		if (goesOn && this.length) this.#play(0);
	}

	/** Begins by itself, as soon as there is a line. Only after a tap that has made a sound. */
	expect() {
		this.at = -1;
		this.#isAhead = true;
	}

	/** Stops, also what is still to come. */
	stop() {
		this.#isAhead = this.#wasOn = false;
		this.at = 0;
		if (this.#isOurs) player.stop();
	}

	/** Keeps up with the player. Call it in an effect. */
	follow() {
		if (this.#isWhole && player.index >= 0) {
			if (player.index !== this.at) this.#startedAt = Date.now();
			this.at = player.index;
			this.#reached = Math.max(this.#reached, this.at);
			if (player.state === 'playing') this.hasBegun = true;
			this.#wasOn = true;
		} else if (this.#isOurs && player.index >= 0) {
			this.at = this.#from + player.index;
		} else if (this.#wasOn && player.lines.length) {
			// Something else is heard now.
			this.#wasOn = false;
		} else if (this.#wasOn && player.state === 'idle') {
			this.#wasOn = false;
			// Whoever leaves the page in the middle of the last line has not come to the end.
			if (!player.hasEnded) return;
			if (!this.#isComplete) this.#isAhead = true;
			else this.#end();
		}
	}

	#end() {
		this.at = 0;
		if (!this.length) return;
		this.#reached = this.length;
		this.onend();
	}

	/** The browser has one voice, so two people sound the same. */
	useStandIn(begins = true) {
		this.#isStandIn = true;
		this.#lines.splice(0, Infinity, ...this.#lines.map((line) => this.#voiced(line)));
		if (begins) this.#play(this.at);
	}
	#voiced(line: Spoken): Spoken {
		return this.#isStandIn ? { ...line, voice: 'woman' } : line;
	}

	#play(index: number, isSkipping = false) {
		this.#isAhead = false;
		this.at = index;
		this.#startedAt = Date.now();
		if (isSkipping) player.skip(this.#lines, index);
		else player.play(this.#lines, index);
	}

	toggle() {
		if (this.#isAhead) {
			this.#isAhead = false;
			this.at = Math.max(0, this.at);
		} else if (this.isOn) player.pause();
		else if (this.state === 'paused') player.resume();
		else this.#play(this.at);
	}
	/** From a line to the end. */
	from(index: number) {
		if (this.#lines[index]) this.#play(index);
	}
	pause() {
		if (this.isOn) this.toggle();
	}
	/** Stops the sound, for as long as nothing is filled in, and goes on with `resume`. */
	hold() {
		if (!this.#isAhead) this.pause();
	}
	resume() {
		if (this.state === 'paused') this.toggle();
	}
	back() {
		const isNew = Date.now() - this.#startedAt < JUST_STARTED || !this.isOn;
		this.#play(Math.max(0, this.at - (isNew ? 1 : 0)), true);
	}
	forward() {
		if (this.at + 1 < this.length) this.#play(this.at + 1, true);
	}
	/** Plays one line, or those from it to another one, and stops. While they are on, it stops them. */
	hear(from: number, to = from) {
		if (this.isHearing(from, to)) return player.stop();
		const lines = this.#lines.slice(from, to + 1);
		if (!lines.length) return;
		this.#isAhead = this.#wasOn = false;
		this.at = this.#from = from;
		this.#some = lines;
		player.play(this.#some);
	}
	/** The beginning of the reply that is read out, as far as it was heard. Null if that is all of it. */
	heardOf(text: string) {
		if (this.current < 0 || this.#reached >= this.length) return null;
		const isFurther = this.#reached > this.current;
		return heardOf(text, this.#lines, Math.max(this.#reached, this.current), isFurther ? 0 : player.share);
	}
	/** One line, for whoever wants to say it, too. */
	lineAt(index: number) {
		return this.#lines[index];
	}
	/** Whether just these lines are being heard. */
	isHearing(from: number, to = from) {
		return this.isOn && !this.#isWhole && this.#from === from && player.lines.length === to - from + 1;
	}

	/** One step slower, and from the slowest back to the speed they like best. */
	slow(usual: number) {
		const slower = SPEEDS.filter((speed) => speed < player.speed).at(-1);
		player.speed = slower ?? usual;
	}
}
