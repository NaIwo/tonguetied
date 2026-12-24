// Plays lines one after another. There is one player for the whole app, so that whatever starts
// stops what played before. The first line has to be played from a tap: phones allow nothing else.
import { untrack } from 'svelte';
import type { Voice } from './listening.ts';
import { sentencesOf } from './sentences.ts';
import { addressOf, SPOKEN_LANGUAGES, type Spoken } from './speech.ts';
import { loudnessOf, type Timing } from './timing.ts';
import { writeWav } from './wav.ts';

/** `failed` if neither the voices of the app nor those of the browser could read the line. */
export type PlayerState = 'idle' | 'waiting' | 'playing' | 'paused' | 'failed';

/** Between two lines, as people take a breath. In milliseconds. */
const BREATH = 350;
/** Between two parts of a sentence. */
const PAUSE = 60;
/** How long before the end of a line the next one is bought. */
const AHEAD = 3000;
/** Whoever taps their way through the lines does not want to hear, or pay for, those in between. */
const SKIP = 250;
/** What is paid for does not go on for ever, once nobody has touched anything for so long. */
const ALONE = 30 * 60_000;
/** How loud it still is while somebody may be about to speak. */
const QUIETER = 0.3;
/** How many characters are read in a second, more or less, while nobody knows how long a sound will be. */
const PACE = 14;
/** How long the voices of the app are left alone after they have not answered. */
const REST = 60_000;

/** What differs by more seconds than this is not the sound that is on. */
const OTHER_SOUND = 0.25;

type SetUp = { speed: number; isUp: boolean; isNatural?: boolean; tag?: string; narrator?: Voice };

class Player {
	/** What was given to `play`, the very same array: whose lines they are can be told by it. */
	lines = $state.raw<readonly Spoken[]>([]);
	/** The line that is playing, paused or waited for; -1 if there is none. */
	index = $state(-1);
	state = $state<PlayerState>('idle');
	/** Whether the last line was heard to its end, and nobody has stopped it before. */
	hasEnded = false;
	#speed = $state(100);
	/** The one in the settings. */
	#saved = 100;

	/** Whether the voices of the app answer, as far as known. */
	#isUp = $state(false);
	/** Which voices these are, see `addressOf`. */
	#tag = '';
	/** Who reads what nobody in particular says. */
	#narrator: Voice = 'woman';
	/** How the words of the line that is on lie in its sound. Null until that is known, or if nobody asks. */
	timing = $state.raw<Timing | null>(null);
	/** How many want to know. */
	#followers = 0;
	/** Called whenever a sound of the app has come, or has not. */
	onanswer = () => {};
	/** Languages the browser has voices for. Empty on the server and without JavaScript. */
	#own = $state.raw<string[]>([]);

	/** One for everything, as a phone lets an element go on by itself once a tap has started it. */
	#audio: HTMLAudioElement | null = null;
	/** Changes with every line started, so that nothing old has a say. */
	#turn = 0;
	/** Whether every line costs them something. */
	#isPaid = false;
	/** The line that was asked for in advance, of this turn. */
	#prepared = 0;
	#timer: ReturnType<typeof setTimeout> | undefined;
	#next: AbortController | null = null;
	#restUntil = 0;
	/** Whether the browser is reading the line itself. */
	#isStandIn = false;
	/** Whether the line has not begun yet, as another tap may follow. */
	#isSkipping = false;
	#touchedAt = Date.now();

	/** In percent. Also changes what is playing now. */
	get speed() {
		return this.#speed;
	}
	set speed(speed: number) {
		this.#speed = speed;
		this.#setRate();
	}

	/** Tells the player what the server knows. Only in a browser. */
	setUp({ speed, isUp, isNatural = false, tag = '', narrator = 'woman' }: SetUp) {
		this.#narrator = narrator;
		this.#isUp = isUp;
		this.#tag = tag;
		this.#isPaid = isNatural;
		// Every form sent brings this again, also while somebody tries out another speed.
		if (speed === this.#saved) return;
		this.#saved = speed;
		this.speed = speed;
	}

	/** Finds out which languages the browser can read. They may be known only after a while. */
	watchBrowser() {
		if (!('speechSynthesis' in window)) return;
		const read = () => {
			this.#own = [...new Set(speechSynthesis.getVoices().map(({ lang }) => codeOf(lang)))];
		};
		read();
		speechSynthesis.addEventListener?.('voiceschanged', read);
		return () => speechSynthesis.removeEventListener?.('voiceschanged', read);
	}

	/** Notices that somebody is there. */
	watchHands() {
		const stop = new AbortController();
		const touch = () => (this.#touchedAt = Date.now());
		for (const type of ['pointerdown', 'keydown', 'wheel'])
			addEventListener(type, touch, { passive: true, capture: true, signal: stop.signal });
		return () => stop.abort();
	}
	/** So long that nobody may be there any more. */
	get isUntouched() {
		return Date.now() - this.#touchedAt > ALONE;
	}
	get isLeftAlone() {
		return this.#isPaid && this.isUntouched;
	}

	/**
	 * Whether there is a voice for a language. False until the page has come alive. A browser reads
	 * everything with the same voice, which is no use when several people talk.
	 */
	can(language: string, people = 1) {
		return (
			(this.#isUp && SPOKEN_LANGUAGES.includes(language)) ||
			(people === 1 && this.#own.includes(language))
		);
	}

	/**
	 * Makes a sound that nobody hears, so that something can be played later without a tap. Call it
	 * right in a tap.
	 */
	unlock() {
		if (this.#audio) return;
		this.#audio = new Audio(URL.createObjectURL(new Blob([writeWav(new Float32Array(800))])));
		this.#audio.play().catch(() => {});
	}

	/** Plays from a line to the end, instead of whatever plays now. Call it right in the tap. */
	play(lines: readonly Spoken[], from = 0) {
		this.stop();
		if (!lines[from]) return;
		this.lines = lines;
		this.#start(from);
	}

	/** The same for somebody who goes from line to line. */
	skip(lines: readonly Spoken[], to: number) {
		// Headphones have buttons for this, too.
		this.#touchedAt = Date.now();
		if (!this.#isPaid) return this.play(lines, to);
		this.stop();
		if (!lines[to]) return;
		// Afterwards it is no longer the tap that begins it.
		this.unlock();
		this.lines = lines;
		this.index = to;
		this.state = 'waiting';
		this.#isSkipping = true;
		this.#timer = setTimeout(() => this.#start(to), SKIP);
	}

	pause() {
		if (this.state !== 'playing' && this.state !== 'waiting') return;
		if (this.#isStandIn) this.#halt();
		clearTimeout(this.#timer);
		this.#audio?.pause();
		this.state = 'paused';
	}

	/** How much of the line that is on has been heard, from 0 to 1. */
	get share() {
		const length = this.#length;
		return length > 0 ? Math.min(1, (this.#audio?.currentTime ?? 0) / length) : 0;
	}
	/** How long that line is, in seconds. While it is still coming, only its text can tell. */
	get #length() {
		const { duration = 0 } = this.#audio ?? {};
		return duration === Infinity ? (this.lines[this.index]?.text.length ?? 0) / PACE : duration;
	}
	/** Makes room for somebody who may be about to say something. A phone does not let a page do that. */
	duck(isOn: boolean) {
		if (this.#audio) this.#audio.volume = isOn ? QUIETER : 1;
	}

	/** Goes on after a pause. */
	resume() {
		if (this.state !== 'paused') return;
		this.#touchedAt = Date.now();
		const audio = this.#audio;
		// The browser's own voices cannot go on in the middle everywhere.
		if (this.#isStandIn || this.#isSkipping || !audio?.currentTime) this.#start(this.index);
		else if (audio.ended) this.#start(this.index + 1);
		else {
			this.state = 'waiting';
			this.#run(audio, this.#turn);
		}
	}

	stop() {
		this.#halt();
		this.lines = [];
		this.index = -1;
		this.state = 'idle';
		this.hasEnded = false;
	}

	#end() {
		this.stop();
		this.hasEnded = true;
	}

	/** Stops the sound and whatever was going to happen next. */
	#halt() {
		this.#turn++;
		clearTimeout(this.#timer);
		this.#next?.abort();
		this.#next = null;
		this.#audio?.pause();
		if (this.#isStandIn) speechSynthesis.cancel();
	}

	#start(index: number) {
		const line = this.lines[index];
		if (!line) return this.#end();
		const turn = ++this.#turn;
		this.timing = null;
		this.index = index;
		this.state = 'waiting';
		this.#isStandIn = this.#isSkipping = false;
		const people = this.#people;
		// Another voice says nothing about the one they want to try out.
		const canStandIn = people === 1 && !line.as && !line.take && line.text !== '';
		const hasStandIn = canStandIn && this.#own.includes(line.language);
		// What the server knew when the page was loaded may be old.
		const isWorthIt = !hasStandIn || (this.#isUp && Date.now() > this.#restUntil);
		if (!line.take && (!SPOKEN_LANGUAGES.includes(line.language) || !isWorthIt))
			return hasStandIn ? this.#standIn(line, turn) : this.#fail();

		const audio = (this.#audio ??= new Audio());
		// Whoever stops early has not paid for a line that they never hear.
		const prepare = () => {
			if (this.state !== 'playing' || this.isLeftAlone) return;
			const left = ((this.#length - audio.currentTime) * 1000) / audio.playbackRate;
			if (turn === this.#turn && !(this.#isPaid && left > AHEAD)) this.#prepare(index + 1);
		};
		audio.ontimeupdate = prepare;
		audio.onplaying = () => {
			// The news may come late, when somebody has stopped it already to say something.
			if (turn !== this.#turn || audio.paused) return;
			this.state = 'playing';
			prepare();
			void this.#measure();
			if (!line.take) this.onanswer();
		};
		audio.onwaiting = () => {
			if (turn === this.#turn && this.state === 'playing') this.state = 'waiting';
		};
		audio.onended = () => this.#goOn(turn);
		audio.onerror = () => {
			if (turn !== this.#turn) return;
			if (line.take) return this.#fail();
			this.onanswer();
			// It broke off while it was still coming. To begin with it once more would not sound better.
			if (line.isLive && audio.currentTime > 0) return this.#goOn(turn);
			// The rest can do without what another language explains.
			if (line.by && !hasStandIn) return this.#goOn(turn);
			// One voice that cannot be tried out says nothing about the others.
			if (!line.as) this.#restUntil = Date.now() + REST;
			if (hasStandIn) this.#standIn(line, turn);
			else this.#fail();
		};
		audio.src = this.#addressOf(line);
		this.#setRate();
		this.#run(audio, turn);
	}

	/** Has it find out when the words are said, for as long as somebody follows them. Call it in an effect. */
	watchWords() {
		this.#followers++;
		untrack(() => void this.#measure());
		return () => this.#followers--;
	}
	/** How far the line is, in seconds. */
	get time() {
		return this.#isStandIn ? 0 : (this.#audio?.currentTime ?? 0);
	}

	/** The sounds that were listened to last, by their address: how long they are, and their words. */
	#measured = new Map<string, { seconds: number; timing: Timing }>();
	/** Finds out when the words of the line that is on are said. */
	async #measure() {
		const [turn, audio, line] = [this.#turn, this.#audio, this.lines[this.index]];
		if (!this.#followers || this.timing || this.#isStandIn || !audio || !line || this.state !== 'playing') return;
		const address = this.#addressOf(line);
		try {
			// It has just been answered. Whatever would have to be bought now is another sound.
			if (!this.#measured.has(address))
				await this.#listenTo(address, await fetch(address, { cache: 'force-cache', headers: { 'X-Kept': 'only' } }));
		} catch {
			// The sentence is still marked, just not each word of it.
		}
		const heard = this.#measured.get(address);
		if (turn !== this.#turn || !heard) return;
		if (Math.abs(heard.seconds - audio.duration) < OTHER_SOUND) this.timing = heard.timing;
	}
	/** As fast as it can, and without being heard. */
	async #listenTo(address: string, response: Response) {
		if (!response.ok) return;
		const starts = response.headers.get('X-Words')?.split(' ').map(Number);
		const sound = await new OfflineAudioContext(1, 1, 44_100).decodeAudioData(await response.arrayBuffer());
		const loudness = loudnessOf(sound.getChannelData(0), sound.sampleRate);
		// This line and the next one are all that is needed.
		for (const old of [...this.#measured.keys()].slice(0, -2)) this.#measured.delete(old);
		this.#measured.set(address, { seconds: sound.duration, timing: starts ? { starts } : { loudness } });
	}

	get #people() {
		return new Set(this.lines.map(({ voice }) => voice ?? 'woman')).size;
	}
	/** Only where several people talk does it matter that the voice is a woman's. */
	#addressOf(spoken: Spoken) {
		// The built-in voices cannot act, so for them it is the same line.
		const line = this.#isPaid ? spoken : { ...spoken, tone: undefined, isLive: undefined };
		const isAnybody = !line.as && (line.voice ?? 'woman') === 'woman' && this.#people === 1;
		return addressOf(isAnybody ? { ...line, voice: this.#narrator } : line, this.#tag);
	}

	#run(audio: HTMLAudioElement, turn: number) {
		audio.play().catch((error: unknown) => {
			// Everything else is also an event of the element.
			const isForbidden = error instanceof DOMException && error.name === 'NotAllowedError';
			if (isForbidden && turn === this.#turn) this.state = 'paused';
		});
	}

	#goOn(turn: number) {
		if (turn !== this.#turn) return;
		if (this.index + 1 >= this.lines.length) return this.#end();
		if (this.isLeftAlone) {
			this.state = 'paused';
			return;
		}
		const pause = this.lines[this.index + 1]?.isJoined ? PAUSE : BREATH;
		this.#timer = setTimeout(() => this.#start(this.index + 1), (pause * 100) / this.#speed);
	}

	/** Has the next line made while this one plays. */
	#prepare(index: number) {
		const line = this.lines[index];
		if (!line || line.take || this.#next || this.#prepared === this.#turn) return;
		this.#prepared = this.#turn;
		this.#next = new AbortController();
		const address = this.#addressOf(line);
		fetch(address, { signal: this.#next.signal })
			.then(async (response) => {
				await (this.#followers ? this.#listenTo(address, response) : response.arrayBuffer());
			})
			.catch(() => {})
			.finally(() => (this.#next = null));
	}

	#fail() {
		this.#halt();
		this.state = 'failed';
	}

	/** The browser reads the line itself. */
	#standIn(line: Spoken, turn: number) {
		this.#isStandIn = true;
		speechSynthesis.cancel();
		// Long ones break off in some browsers.
		const sentences = sentencesOf(line.text, line.language);
		sentences.forEach(({ segment, index: from }, index) => {
			const utterance = new SpeechSynthesisUtterance(segment);
			utterance.lang = accentOf(line.language);
			utterance.rate = this.#speed / 100;
			utterance.onstart = () => {
				if (turn === this.#turn) this.state = 'playing';
			};
			// Some voices say where they are.
			utterance.onboundary = ({ charIndex }) => {
				if (turn === this.#turn) this.timing = { at: from + charIndex };
			};
			if (index === sentences.length - 1) utterance.onend = () => this.#goOn(turn);
			utterance.onerror = () => {
				if (turn === this.#turn) this.#fail();
			};
			speechSynthesis.speak(utterance);
		});
	}

	#setRate() {
		if (!this.#audio) return;
		// They hear themselves as they were.
		const speed = this.lines[this.index]?.take ? 100 : this.#speed;
		// The rate falls back to the default one with every new sound.
		this.#audio.defaultPlaybackRate = this.#audio.playbackRate = speed / 100;
	}
}

const codeOf = (tag: string) => tag.split(/[-_]/)[0]?.toLowerCase() ?? '';

/** The way a language is spoken where most would expect it, such as "es-ES", if there is a voice. */
function accentOf(language: string) {
	const tags = speechSynthesis
		.getVoices()
		.map(({ lang }) => lang.replace('_', '-'))
		.filter((tag) => codeOf(tag) === language);
	const usual = `${language}-${new Intl.Locale(language).maximize().region}`;
	return tags.includes(usual) ? usual : (tags[0] ?? language);
}

export const player = new Player();
