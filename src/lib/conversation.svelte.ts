// A conversation in which nobody has to press anything: the microphone stays open, what is said is sent
// at every pause that may be the end of it, and the teacher stops when somebody cuts in. See turns.ts for
// whose turn it is, and `say` on the server for what becomes of what was said.
import type { Level } from './levels.ts';
import type { Moment } from './moment.ts';
import { openMic, type OpenMic } from './open-mic.ts';
import { RECORDING_MAX } from './pronunciation.ts';
import { explainRecorder } from './recorder.ts';
import { post, talk, type Answer, type Said } from './talk.svelte.ts';
import type { Tape } from './tape.svelte.ts';
import { beganBefore, Turns, type Happening, type Teacher } from './turns.ts';
import { player } from './voice.svelte.ts';

type Answered = Extract<Answer, { job: unknown }>;
type Options = {
	lesson: string;
	level: Level;
	/** The last reply: how it is read out, and what is written. */
	reply: () => { tape: Tape | null; text: string };
	/** The teacher is not done writing. */
	isBusy: () => boolean;
	/** What they have said is a message now, and the teacher answers it. */
	onanswer: (answer: Answered) => void;
};

/** What somebody says until they have heard the answer. */
type Turn = {
	id: string;
	/** When it was noticed. This and everything here is in seconds since the microphone was opened. */
	begunAt: number;
	/** Where its recording begins. */
	from: number;
	/** What was said before that, as it was written down. */
	before: string;
	/** How much of the last reply they have heard, if they have cut in. */
	heard: string | null;
	part: number;
	/** What was sent last, until there is more. */
	sent: Said | null;
	/** What was answered, and when. */
	answered: { text: string; at: number } | null;
};
/** What is to be sent of a turn: everything up to a point in time. */
type Portion = { turn: Turn; to: number; isOpen: boolean };

/** Sound takes a moment to come out of a loudspeaker and to get back in. */
const TRAVEL = 0.3;
/** Whoever goes on while the teacher only begins was not done, and has not heard anything yet. */
const BARELY = 1.5;
/** What is longer than this is written down in several pieces, so that no recording gets too long. */
const PIECE = 12;
/** Nobody speaks for so long without a pause, but there has to be room for what comes next. */
const LONGEST = RECORDING_MAX - 4;
/** Less than this says nothing. */
const SHORTEST = 1;
/** So many sounds in a row that were no words mean that it is loud where they are. */
const NOISES = 3;

const NOTHING = 'Nothing was heard.';
export const INTERRUPTED = 'You were interrupted.';

export class Conversation {
	readonly #options: Options;
	#turns: Turns;
	#mic: OpenMic | null = null;
	/** Changes with every start and end, as browsers and servers may take a while to answer. */
	#try = 0;
	/** The try in which something is being sent. */
	#sendingIn = -1;
	#now = 0;
	#turn: Turn | null = null;
	#portion: Portion | null = null;
	/** When a reply was heard last, and when which one began. */
	#soundAt = -Infinity;
	#sound: { of: Tape | null; at: number } = { of: null, at: -Infinity };
	#noises = 0;

	state = $state<'opening' | 'open' | 'paused'>('paused');
	/** It was never open so far. */
	isNew = $state(true);
	/** Why it is paused, unless they have wanted that. */
	notice = $state('');
	/** The same, for what has gone wrong. */
	problem = $state('');
	/** How loud it is, from 0 to 1. */
	level = $state(0);
	/** They are speaking, or may go on. Nothing is said to them then. */
	isHearing = $state(false);
	/** They have stopped in the middle of something. */
	isWaiting = $state(false);
	/** What they have said so far, until it is a message. */
	text = $state('');
	/** There is so much noise that tapping would work better. */
	isNoisy = $state(false);

	constructor(options: Options) {
		this.#options = options;
		this.#turns = new Turns(options.level);
	}

	/** Opens the microphone. The browser may ask first. */
	async open() {
		if (this.state !== 'paused') return;
		const own = ++this.#try;
		this.state = 'opening';
		this.notice = this.problem = '';
		this.#noises = 0;
		this.isNoisy = false;
		try {
			const mic = await openMic({
				onmoment: (moment, at) => {
					if (own === this.#try) this.#hear(moment, at);
				},
				onend: () => {
					if (own === this.#try) this.pause('The microphone was closed.');
				}
			});
			if (own !== this.#try) return mic.close();
			this.#mic = mic;
			this.#turns = new Turns(this.#options.level);
			this.state = 'open';
			this.isNew = false;
			this.#options.reply().tape?.resume();
		} catch (error) {
			if (own !== this.#try) return;
			this.state = 'paused';
			this.problem = explainRecorder(error);
		}
	}

	/** Closes the microphone. What they were saying is kept until they send or delete it. */
	pause(notice = '') {
		if (this.state === 'paused') return;
		this.#options.reply().tape?.hold();
		this.close();
		this.notice = notice;
	}

	/** Ends it, wherever it is. What is `over` does not have to hear the rest. */
	close(isOver = false) {
		const [turn, mic, to] = [this.#turn, this.#mic, this.#now];
		// What is on its way already is only kept if it does not arrive, and somebody who only laughs is not interrupted.
		const isSent = this.#sendingIn === this.#try && this.#turns.state !== 'speaking';
		const isWorthIt = this.#turns.hasWords && to - (turn?.begunAt ?? to) > SHORTEST;
		if (mic && turn && !isOver && this.isHearing && !isSent && isWorthIt) this.#keep(turn, to, INTERRUPTED);
		this.#try++;
		mic?.close();
		this.#mic = this.#turn = this.#portion = null;
		this.#turns.settle();
		this.#now = 0;
		this.#soundAt = -Infinity;
		this.#sound = { of: null, at: -Infinity };
		player.duck(false);
		this.state = 'paused';
		this.isHearing = this.isWaiting = false;
		this.text = '';
		this.level = 0;
	}

	#keep(turn: Turn, to: number, problem: string) {
		void this.#record({ turn, to, isOpen: false }).then((said) => said && talk.keep(said, problem));
	}
	async #record({ turn, to, isOpen }: Portion): Promise<Said | null> {
		// Nothing was said since they paused, so it is the same recording.
		if (turn.sent && !isOpen && this.#turns.state !== 'speaking') return { ...turn.sent, isOpen };
		const { id, before, heard, from } = turn;
		const part = ++turn.part;
		const take = await this.#mic?.take(from, to);
		if (!take) return null;
		return (turn.sent = { id, lesson: this.#options.lesson, take, part, before, isOpen, heard });
	}

	get #teacher(): Teacher {
		if (this.#now - this.#soundAt < TRAVEL) return 'speaking';
		return this.#options.reply().tape?.isOn || this.#options.isBusy() ? 'busy' : 'silent';
	}

	#hear(moment: Moment, at: number) {
		this.#now = at;
		// Smooth enough to look at.
		this.level = Math.max(moment.level, this.level * 0.8);
		if (player.state === 'playing') {
			const { tape } = this.#options.reply();
			this.#soundAt = at;
			if (tape?.isOn && tape !== this.#sound.of) this.#sound = { of: tape, at };
		}
		const teacher = this.#teacher;
		const hadWords = this.#turns.hasWords;
		const happening = this.#turns.hear(moment, at * 1000, teacher);
		player.duck(this.#turns.isSuspected);
		if (happening) this.#act(happening, teacher, hadWords);
		const turn = this.#turn;
		const isLong = turn && this.#turns.state === 'speaking' && at - turn.from > LONGEST;
		if (isLong && !this.#portion && this.#sendingIn !== this.#try) this.#send(turn, true);
	}

	#act(happening: Happening, teacher: Teacher, hadWords: boolean) {
		if (happening === 'gone') return this.pause('You have been quiet for a while.');
		if (happening === 'begun') return this.#begin(teacher, hadWords);
		const turn = this.#turn;
		if (!turn) return;
		if (happening === 'resumed') this.#goOn(turn);
		// What sounded finished is answered already.
		else if (happening === 'paused' || !turn.answered) this.#send(turn, happening === 'paused');
	}

	#begin(teacher: Teacher, hadWords: boolean) {
		// So long that it may be the television.
		if (player.isUntouched) return this.pause('Are you still there?');
		const { tape, text } = this.#options.reply();
		const isSpeaking = teacher === 'speaking';
		if (this.#turn && !this.#isHeard(this.#turn, teacher)) {
			this.#goOn(this.#turn);
			// They may only laugh now, but what they have said before that is still in it.
			this.#turns.hasWords ||= hadWords;
		} else {
			const from = Math.max(0, this.#now - beganBefore(teacher));
			const heard = isSpeaking && tape?.isOn ? tape.heardOf(text) : null;
			const new_ = { from, before: '', heard, part: 0, sent: null, answered: null };
			this.#turn = { id: crypto.randomUUID(), begunAt: this.#now, ...new_ };
			this.text = '';
			this.isHearing = true;
		}
		// It may also be a word that they have tapped.
		if (tape?.isOn) tape.hold();
		else if (isSpeaking) player.stop();
		this.#soundAt = -Infinity;
		player.duck(false);
	}

	/** Whether the answer to it was heard, or there is none to be heard. */
	#isHeard({ answered }: Turn, teacher: Teacher) {
		if (!answered) return false;
		return teacher === 'silent' || (this.#sound.at > answered.at && this.#now - this.#sound.at > BARELY);
	}

	/** They were not done. */
	#goOn(turn: Turn) {
		turn.sent = null;
		this.isHearing = true;
		this.isWaiting = false;
	}

	#send(turn: Turn, isOpen: boolean) {
		this.#portion = { turn, to: this.#now, isOpen };
		if (this.#sendingIn !== this.#try) void this.#sendAll();
	}

	/** One after the other, and only the latest of what has come together in the meantime. */
	async #sendAll() {
		const own = (this.#sendingIn = this.#try);
		while (this.#portion && own === this.#try) {
			const portion: Portion = this.#portion;
			this.#portion = null;
			const said = await this.#record(portion);
			if (!said) break;
			const answer = await post(said);
			if (own === this.#try) this.#take(answer, portion, said);
			else this.#takeLate(answer, portion.turn, said);
		}
		if (this.#sendingIn === own) this.#sendingIn = -1;
	}

	/** It was paused in the meantime. */
	#takeLate(answer: Answer, turn: Turn, said: Said) {
		// They were saying more, and that is kept.
		if (turn.sent?.part !== said.part) return;
		if ('job' in answer) return this.#options.onanswer(answer);
		// Noise is over and done with.
		const isLost = 'is' in answer ? answer.is === 'open' : !answer.isFinal;
		if (isLost) talk.keep({ ...said, isOpen: false }, INTERRUPTED);
	}

	#take(answer: Answer, { turn, to }: Portion, said: Said) {
		if (turn !== this.#turn) return;
		// While it was on its way they were waited for long enough, and that was all they wanted to say.
		if ('job' in answer && turn.sent === said) this.#portion = null;
		const goesOn = this.#turns.state === 'speaking' || this.#portion !== null;
		if ('problem' in answer && answer.problem !== NOTHING) {
			// All of it, whatever it was that went wrong.
			if (goesOn) this.#keep({ ...turn, sent: null }, this.#now, answer.problem);
			else if (!answer.isFinal) talk.keep({ ...said, isOpen: false }, answer.problem);
			this.#turn = null;
			this.pause();
			if (answer.isFinal) this.problem = answer.problem;
			return;
		}
		if ('problem' in answer || ('is' in answer && answer.is !== 'open')) {
			if ('problem' in answer) this.#noises++;
			if (this.#noises >= NOISES) this.isNoisy = true;
			// It was no words, or none that the teacher would stop for.
			if (goesOn) turn.from = to;
			else this.#drop('is' in answer && answer.is === 'echo');
			return;
		}
		this.#noises = 0;
		this.text = answer.text;
		if (to - turn.from > PIECE) Object.assign(turn, { before: answer.text, from: to });
		if ('is' in answer) {
			turn.answered = null;
			this.isWaiting = !goesOn;
			return;
		}
		const isSame = turn.answered?.text === answer.text;
		turn.answered = { text: answer.text, at: isSame ? turn.answered!.at : this.#now };
		this.#options.onanswer(answer);
		if (goesOn) return;
		this.isHearing = this.isWaiting = false;
		// Only a noise came after what was answered already.
		if (isSame) this.#options.reply().tape?.resume();
	}

	#drop(isEcho: boolean) {
		this.#turn = this.#portion = null;
		this.isHearing = this.isWaiting = false;
		this.text = '';
		if (isEcho) this.#turns.mistake();
		else this.#turns.settle();
		this.#options.reply().tape?.resume();
	}
}
