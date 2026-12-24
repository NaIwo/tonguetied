import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Spoken } from './speech.ts';
import { Tape } from './tape.svelte.ts';
import { player } from './voice.svelte.ts';

/** Plays nothing, but says so like the element in a browser. */
class FakeAudio {
	static last: FakeAudio;
	/** Whether what is asked for can be played. */
	static works = true;
	src = '';
	currentTime = 0;
	duration = NaN;
	ended = false;
	playbackRate = 1;
	defaultPlaybackRate = 1;
	paused = true;
	onplaying?: () => void;
	ontimeupdate?: () => void;
	onended?: () => void;
	onerror?: () => void;
	constructor() {
		FakeAudio.last = this;
	}
	async play() {
		this.paused = false;
		if (FakeAudio.works) return;
		this.onerror?.();
		throw new DOMException('', 'NotSupportedError');
	}
	pause() {
		this.paused = true;
	}
	/** The sound has arrived. */
	begin() {
		this.ended = false;
		this.currentTime = 0.1;
		this.onplaying?.();
	}
	end() {
		this.ended = true;
		this.onended?.();
	}
}

type Utterance = { text: string; lang: string; rate: number; onstart?: () => void; onend?: () => void };
const said: Utterance[] = [];
const browser = {
	voices: [] as { lang: string }[],
	getVoices: () => browser.voices,
	speak: (one: Utterance) => said.push(one),
	cancel: vi.fn()
};
const fetched: string[] = [];

const es = (text: string, voice?: Spoken['voice']): Spoken => ({ text, language: 'es', voice });
const asked = () => new URL(FakeAudio.last.src, 'http://x').searchParams.get('text');
function setUp({ isUp = true, voices = [] as string[] } = {}) {
	browser.voices = voices.map((lang) => ({ lang }));
	player.setUp({ speed: 100, isUp });
	player.watchBrowser();
}

beforeEach(() => {
	vi.useFakeTimers({ now: Date.now() + 1_000_000 });
	vi.stubGlobal('window', { speechSynthesis: browser });
	vi.stubGlobal('speechSynthesis', browser);
	vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(public text: string) {} });
	vi.stubGlobal('Audio', FakeAudio);
	vi.stubGlobal('fetch', async (url: string) => {
		fetched.push(new URL(url, 'http://x').searchParams.get('text') ?? '');
		return new Response('');
	});
	FakeAudio.works = true;
	said.length = fetched.length = 0;
});
afterEach(() => {
	player.stop();
	player.speed = 100;
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

it('plays lines one after another and has the next one made', () => {
	setUp();
	const lines = [es('uno'), es('dos', 'man'), es('tres')];
	player.play(lines);
	expect(player).toMatchObject({ lines, index: 0, state: 'waiting' });
	expect(asked()).toBe('uno');
	expect(fetched).toEqual([]);
	FakeAudio.last.begin();
	expect(player.state).toBe('playing');
	expect(fetched).toEqual(['dos']);
	FakeAudio.last.end();
	expect(player.index).toBe(0);
	vi.advanceTimersByTime(400);
	expect(player).toMatchObject({ index: 1, state: 'waiting' });
	expect(FakeAudio.last.src).toContain('/voice/es/man?');
	player.play(lines, 2);
	FakeAudio.last.begin();
	FakeAudio.last.end();
	expect(player).toMatchObject({ lines: [], index: -1, state: 'idle' });
});

it('buys the next line only when this one is nearly over', () => {
	setUp();
	player.setUp({ speed: 100, isUp: true, isNatural: true });
	player.play([es('uno'), es('dos'), es('tres')]);
	const audio = FakeAudio.last;
	// Before it plays, it may still tell the time of the line before.
	audio.ontimeupdate?.();
	expect(fetched).toEqual([]);
	audio.duration = 10;
	audio.begin();
	audio.currentTime = 6;
	audio.ontimeupdate?.();
	expect(fetched).toEqual([]);
	for (audio.currentTime = 7.5; audio.currentTime < 10; audio.currentTime += 0.5) audio.ontimeupdate?.();
	expect(fetched).toEqual(['dos']);
	player.stop();
	audio.ontimeupdate?.();
	expect(fetched).toEqual(['dos']);
});

it('reads a line of a conversation while it is still coming', () => {
	setUp();
	const lines = [es('uno dos tres, cuatro cinco'), es('seis')].map((line) => ({ ...line, isLive: true }));
	const isLive = () => new URL(FakeAudio.last.src, 'http://x').searchParams.has('live');
	// The built-in voices are as fast as they can be.
	player.play(lines);
	expect(isLive()).toBe(false);
	player.stop();
	player.setUp({ speed: 100, isUp: true, isNatural: true });
	player.play(lines);
	expect(isLive()).toBe(true);
	const audio = FakeAudio.last;
	audio.duration = Infinity;
	audio.begin();
	// Nobody knows how long it is going to be, so its text has to tell.
	expect(player.share).toBeCloseTo(0.05, 1);
	audio.ontimeupdate?.();
	expect(fetched).toEqual(['seis']);
	audio.currentTime = 60;
	expect(player.share).toBe(1);
	audio.currentTime = 1;
	audio.duration = 2;
	expect(player.share).toBe(0.5);
	// It breaks off, and is not begun again.
	audio.onerror?.();
	vi.advanceTimersByTime(400);
	expect(player).toMatchObject({ index: 1, state: 'waiting' });
	expect(asked()).toBe('seis');
	expect(said).toEqual([]);
});

it('finds out when the words are said, but only while somebody follows them', async () => {
	setUp();
	const asked: [string, unknown][] = [];
	vi.stubGlobal('fetch', async (url: string, { headers }: RequestInit = {}) => {
		asked.push([new URL(url, 'http://x').searchParams.get('text') ?? '', headers]);
		return new Response('a sound');
	});
	const sound = { duration: 2, sampleRate: 1000, getChannelData: () => new Float32Array(2000).fill(0.5) };
	vi.stubGlobal('OfflineAudioContext', class { decodeAudioData = async () => sound; });
	const begin = async (duration = 2) => {
		FakeAudio.last.duration = duration;
		FakeAudio.last.begin();
		await vi.advanceTimersByTimeAsync(1);
	};
	const lines = [es('uno'), es('dos'), es('tres'), es('cuatro')];
	player.play(lines);
	await begin();
	expect(player.timing).toBeNull();
	expect(asked).toEqual([['dos', undefined]]);

	const stop = player.watchWords();
	await vi.advanceTimersByTimeAsync(1);
	// It must not be bought again if it is not there any more.
	expect(asked.at(-1)).toEqual(['uno', { 'X-Kept': 'only' }]);
	expect(player.timing).toMatchObject({ loudness: { step: 0.01 } });
	player.play(lines, 1);
	expect(player.timing).toBeNull();
	await begin();
	expect(player.timing).not.toBeNull();
	// This one is known already, as it was made ahead of time.
	asked.length = 0;
	player.play(lines, 2);
	await begin();
	expect(player.timing).not.toBeNull();
	expect(asked).toEqual([['cuatro', undefined]]);
	// Another sound has come instead of the one that is on.
	player.play(lines, 3);
	await begin(5);
	expect(player.timing).toBeNull();
	stop();
	player.stop();
});

it('goes on where it was paused', () => {
	setUp();
	player.play([es('uno'), es('dos')]);
	FakeAudio.last.begin();
	player.pause();
	expect(player.state).toBe('paused');
	expect(FakeAudio.last.paused).toBe(true);
	player.resume();
	expect(FakeAudio.last).toMatchObject({ paused: false, currentTime: 0.1 });
	FakeAudio.last.begin();
	expect(player.state).toBe('playing');

	// Between two lines.
	FakeAudio.last.end();
	player.pause();
	vi.advanceTimersByTime(5000);
	expect(player).toMatchObject({ index: 0, state: 'paused' });
	player.resume();
	expect(player.index).toBe(1);
	expect(asked()).toBe('dos');
});

it('changes the speed of what is playing and of what follows', () => {
	setUp();
	player.play([es('uno'), es('dos')]);
	player.speed = 80;
	expect(FakeAudio.last).toMatchObject({ playbackRate: 0.8, defaultPlaybackRate: 0.8 });
	// The page brings the saved one again with every form.
	setUp();
	expect(player.speed).toBe(80);
});

it('has the browser read when the voices do not answer', () => {
	setUp({ voices: ['pl-PL', 'es-MX', 'es_ES'] });
	FakeAudio.works = false;
	const lines = [es('Hola. ¿Qué tal?'), es('Adiós.')];
	player.play(lines);
	expect(said.map(({ text }) => text.trim())).toEqual(['Hola.', '¿Qué tal?']);
	expect(said[0]).toMatchObject({ lang: 'es-ES', rate: 1 });
	said[0]?.onstart?.();
	expect(player.state).toBe('playing');
	said[1]?.onend?.();
	vi.advanceTimersByTime(400);
	// Not asked again right away.
	FakeAudio.works = true;
	expect(said.at(-1)?.text).toBe('Adiós.');
	player.pause();
	expect(browser.cancel).toHaveBeenCalled();
	said.at(-1)?.onend?.();
	expect(player).toMatchObject({ index: 1, state: 'paused' });
	player.stop();
	vi.advanceTimersByTime(120_000);
	player.play(lines);
	expect(asked()).toBe('Hola. ¿Qué tal?');
	expect(said).toHaveLength(3);
});

it('does not have the browser read a conversation', () => {
	setUp({ voices: ['es-ES'] });
	FakeAudio.works = false;
	player.play([es('¿Qué tal?', 'woman'), es('Bien.', 'man')]);
	expect(player.state).toBe('failed');
	expect(said).toEqual([]);
	// Trying again is worth it.
	FakeAudio.works = true;
	player.play([es('¿Qué tal?', 'woman'), es('Bien.', 'man')]);
	expect(player.state).toBe('waiting');
});

it('tells only voices that can act how something is said', () => {
	const tone = () => new URL(FakeAudio.last.src, 'http://x').searchParams.get('tone');
	setUp();
	player.play([{ ...es('uno'), tone: 'annoyed' }]);
	expect(tone()).toBeNull();
	player.setUp({ speed: 100, isUp: true, isNatural: true });
	player.play([{ ...es('uno'), tone: 'annoyed' }]);
	expect(tone()).toBe('annoyed');
});

it('knows what can be read', () => {
	setUp({ voices: ['pt-PT', 'es-ES'] });
	expect(['es', 'pl', 'pt', 'ja'].map((language) => player.can(language))).toEqual([true, true, true, false]);
	setUp({ isUp: false, voices: ['pt-PT', 'es-ES'] });
	expect(['es', 'pl', 'pt', 'ja'].map((language) => player.can(language))).toEqual([true, false, true, false]);
	expect(player.can('es', 2)).toBe(false);
});

it('asks for the voices it was told about', () => {
	const parameter = (name: string) => new URL(FakeAudio.last.src, 'http://x').searchParams.get(name);
	setUp();
	player.play([es('uno')]);
	expect(parameter('v')).toBeNull();
	player.setUp({ speed: 100, isUp: true, tag: 'abc' });
	const heard = vi.spyOn(player, 'onanswer');
	player.play([{ ...es('uno'), as: 'Lucia' }]);
	expect(['v', 'as'].map(parameter)).toEqual(['abc', 'Lucia']);
	expect(heard).not.toHaveBeenCalled();
	FakeAudio.last.begin();
	expect(heard).toHaveBeenCalledOnce();
});

it('has nobody stand in for a voice that is being tried out', () => {
	// Nothing is left of what went wrong before.
	vi.advanceTimersByTime(60_001);
	setUp({ voices: ['es-ES'] });
	player.play([{ ...es('uno'), as: 'Lucia' }]);
	const answered = vi.spyOn(player, 'onanswer');
	FakeAudio.last.onerror?.();
	expect(player.state).toBe('failed');
	expect(answered).toHaveBeenCalledOnce();
	expect(said).toEqual([]);
	// The others are not given up for it.
	player.play([es('dos')]);
	expect(FakeAudio.last.src).toContain('dos');
	expect(player.state).toBe('waiting');
});

it('plays what somebody has just said as it was', async () => {
	setUp({ isUp: false });
	const onanswer = vi.fn();
	player.onanswer = onanswer;
	player.speed = 60;
	const take: Spoken = { text: 'Hola', language: 'xx', take: 'blob:1' };
	player.play([take]);
	expect(FakeAudio.last).toMatchObject({ src: 'blob:1', playbackRate: 1 });
	FakeAudio.last.begin();
	expect(player.state).toBe('playing');
	FakeAudio.works = false;
	player.play([take]);
	expect(player.state).toBe('failed');
	expect(onanswer).not.toHaveBeenCalled();
	player.onanswer = () => {};
});

it('leaves out an explanation that nobody can read, but not the rest', () => {
	vi.advanceTimersByTime(60_001);
	setUp();
	expect(player.can('pt')).toBe(false);
	expect(player.can('pl')).toBe(true);
	player.play([{ text: 'Czyli', language: 'pl', by: 'es' }, { ...es('dos'), isJoined: true }]);
	expect(FakeAudio.last.src).toContain('by=es');
	FakeAudio.last.onerror?.();
	vi.advanceTimersByTime(100);
	expect(asked()).toBe('dos');
	expect(player.state).toBe('waiting');
});

it('reads what is still being written, and stops for good when told to', () => {
	vi.advanceTimersByTime(60_001);
	setUp();
	const [one, two, three] = [es('uno'), es('dos'), es('tres')];
	const tape = new Tape();
	tape.fill([one, two], true);
	expect(player.state).toBe('idle');

	const live = new Tape();
	live.expect();
	expect(live).toMatchObject({ state: 'waiting', isOn: true });
	live.fill([one], false);
	expect(asked()).toBe('uno');
	FakeAudio.last.begin();
	live.follow();
	FakeAudio.last.end();
	live.follow();
	expect(live.state).toBe('waiting');
	live.fill([one, two], false);
	expect(asked()).toBe('dos');
	live.follow();
	live.stop();
	live.follow();
	live.fill([one, two, three], true);
	expect(live).toMatchObject({ state: 'idle', length: 3 });
	expect(asked()).toBe('dos');
	// Once more, from the beginning.
	live.toggle();
	expect(asked()).toBe('uno');
});

it('goes on when other lines take the place of these, and only then', () => {
	vi.advanceTimersByTime(60_001);
	setUp();
	const tape = new Tape();
	tape.onend = vi.fn(() => tape.expect());
	tape.change([es('uno'), es('dos')]);
	expect(player.state).toBe('idle');

	tape.from(1);
	expect(asked()).toBe('dos');
	FakeAudio.last.begin();
	tape.follow();
	FakeAudio.last.end();
	tape.follow();
	expect(tape.onend).toHaveBeenCalledOnce();
	expect(tape).toMatchObject({ state: 'waiting', at: -1 });
	tape.change([es('tres'), es('cuatro')]);
	expect(tape).toMatchObject({ isOn: true, at: 0, length: 2 });
	expect(asked()).toBe('tres');

	FakeAudio.last.begin();
	tape.follow();
	tape.pause();
	tape.pause();
	expect(tape.state).toBe('paused');
	tape.change([es('cinco')]);
	expect(tape).toMatchObject({ state: 'idle', at: 0 });
	expect(asked()).toBe('tres');
});

it('has not come to the end when somebody leaves in the middle of the last line', () => {
	vi.advanceTimersByTime(60_001);
	setUp();
	const tape = new Tape();
	tape.onend = vi.fn();
	tape.change([es('uno'), es('dos')]);
	const leave = () => {
		tape.follow();
		player.stop();
		tape.follow();
	};
	tape.from(1);
	FakeAudio.last.begin();
	leave();
	tape.from(1);
	FakeAudio.last.begin();
	tape.follow();
	tape.pause();
	leave();
	expect(tape.onend).not.toHaveBeenCalled();
	expect(tape).toMatchObject({ state: 'idle', at: 1 });

	// Nor when it is still to come, as another one has ended before.
	tape.from(1);
	tape.follow();
	FakeAudio.last.end();
	tape.follow();
	expect(tape.onend).toHaveBeenCalledOnce();
	tape.from(1);
	leave();
	expect(tape.onend).toHaveBeenCalledOnce();
});

it('plays only some of the lines, and stops', () => {
	vi.advanceTimersByTime(60_001);
	setUp();
	const tape = new Tape();
	tape.onend = vi.fn();
	tape.change([es('uno'), es('dos'), es('tres'), es('cuatro')]);
	tape.hear(1, 2);
	expect(asked()).toBe('dos');
	expect([tape.isHearing(1, 2), tape.isHearing(1)]).toEqual([true, false]);
	for (const at of [1, 2]) {
		FakeAudio.last.begin();
		tape.follow();
		expect(tape.at).toBe(at);
		FakeAudio.last.end();
		vi.advanceTimersByTime(1000);
		tape.follow();
	}
	expect(asked()).toBe('tres');
	expect(tape).toMatchObject({ state: 'idle', isOn: false });
	expect(tape.onend).not.toHaveBeenCalled();
	// Once more is a tap to stop it.
	tape.hear(1, 2);
	tape.hear(1, 2);
	expect(tape.isHearing(1, 2)).toBe(false);
});

it('has not come to the end when something else is heard', () => {
	vi.advanceTimersByTime(60_001);
	setUp();
	const tape = new Tape();
	tape.onend = vi.fn();
	tape.change([es('uno')]);
	tape.toggle();
	FakeAudio.last.begin();
	tape.follow();
	player.play([es('otra cosa')]);
	tape.follow();
	player.stop();
	tape.follow();
	expect(tape.onend).not.toHaveBeenCalled();
});

describe('voices that cost something', () => {
	const lines = [es('uno'), es('dos'), es('tres'), es('cuatro')];
	const setUpPaid = () => {
		vi.advanceTimersByTime(60_001);
		player.setUp({ speed: 100, isUp: true, isNatural: true });
		const tape = new Tape();
		tape.change(lines);
		return tape;
	};

	it('do not read what somebody only taps past', () => {
		const tape = setUpPaid();
		tape.toggle();
		expect(asked()).toBe('uno');
		FakeAudio.last.begin();
		tape.forward();
		vi.advanceTimersByTime(100);
		tape.forward();
		vi.advanceTimersByTime(100);
		tape.forward();
		expect(tape).toMatchObject({ at: 3, state: 'waiting' });
		expect(FakeAudio.last.paused).toBe(true);
		expect(asked()).toBe('uno');
		tape.back();
		vi.advanceTimersByTime(250);
		expect(asked()).toBe('tres');
		expect(fetched).toEqual([]);
	});

	it('go on where somebody has gone, even if they paused at once', () => {
		const tape = setUpPaid();
		tape.toggle();
		FakeAudio.last.begin();
		tape.forward();
		tape.pause();
		vi.advanceTimersByTime(1000);
		expect(asked()).toBe('uno');
		tape.toggle();
		expect(asked()).toBe('dos');
	});

	it('stop after a sentence when nobody has been there for long, and go on when they are back', () => {
		const tape = setUpPaid();
		tape.toggle();
		FakeAudio.last.begin();
		vi.advanceTimersByTime(31 * 60_000);
		FakeAudio.last.ontimeupdate?.();
		FakeAudio.last.duration = 1;
		FakeAudio.last.ontimeupdate?.();
		expect(fetched).toEqual([]);
		FakeAudio.last.end();
		vi.advanceTimersByTime(1000);
		expect(tape.state).toBe('paused');
		expect(asked()).toBe('uno');
		tape.toggle();
		expect(asked()).toBe('dos');
		FakeAudio.last.begin();
		FakeAudio.last.end();
		vi.advanceTimersByTime(1000);
		expect(asked()).toBe('tres');
	});
});

it('goes on by itself as long as it costs nothing, and does not wait for a second tap', () => {
	vi.advanceTimersByTime(60_001);
	setUp();
	const tape = new Tape();
	tape.change([es('uno'), es('dos'), es('tres')]);
	tape.forward();
	expect(asked()).toBe('dos');
	FakeAudio.last.begin();
	vi.advanceTimersByTime(31 * 60_000);
	FakeAudio.last.end();
	vi.advanceTimersByTime(1000);
	expect(asked()).toBe('tres');
});

describe('a reply they cut in on', () => {
	const REPLY = 'Hola, Marek. ¿Qué tal el día?';
	const listen = () => {
		setUp();
		const tape = new Tape();
		tape.onend = vi.fn();
		tape.fill([es('Hola, Marek.'), es('¿Qué tal el día?')], true);
		tape.from(0);
		tape.follow();
		return tape;
	};
	/** The line that is on begins, or comes to its end and the next one begins. */
	const goOn = (tape: Tape, isNext = false) => {
		if (isNext) FakeAudio.last.end();
		vi.advanceTimersByTime(1000);
		tape.follow();
		FakeAudio.last.begin();
		tape.follow();
	};
	const hearUpTo = (share: number) =>
		Object.assign(FakeAudio.last, { duration: 2, currentTime: 2 * share });

	it('has begun once there is a sound, and not before', () => {
		const tape = listen();
		expect(tape.hasBegun).toBe(false);
		goOn(tape);
		expect(tape.hasBegun).toBe(true);
	});

	it('knows how far they have heard it', () => {
		const tape = listen();
		goOn(tape);
		hearUpTo(0.5);
		expect(tape.heardOf(REPLY)).toBe('Hola');
		goOn(tape, true);
		hearUpTo(0.6);
		expect(tape.heardOf(REPLY)).toBe('Hola, Marek. ¿Qué tal');
	});

	it('does not forget what they heard when they go back', () => {
		const tape = listen();
		goOn(tape);
		goOn(tape, true);
		tape.back();
		tape.follow();
		hearUpTo(0.1);
		expect(tape.current).toBe(0);
		expect(tape.heardOf(REPLY)).toBe('Hola, Marek');
	});

	it('was heard as a whole once it has ended, whatever is played again', () => {
		const tape = listen();
		goOn(tape);
		goOn(tape, true);
		FakeAudio.last.end();
		tape.follow();
		expect(tape.onend).toHaveBeenCalledOnce();
		expect(tape.heardOf(REPLY)).toBeNull();
		tape.from(0);
		goOn(tape);
		hearUpTo(0.1);
		expect(tape.heardOf(REPLY)).toBeNull();
	});

	it('is held, and goes on from there', () => {
		const tape = listen();
		goOn(tape);
		tape.hold();
		expect(tape.state).toBe('paused');
		tape.resume();
		FakeAudio.last.begin();
		expect(tape.state).toBe('playing');
		tape.resume();
		expect(tape).toMatchObject({ state: 'playing', at: 0 });
	});

	it('goes on by itself with what is only written while it is held', () => {
		setUp();
		const tape = new Tape();
		tape.expect();
		tape.hold();
		expect(tape.state).toBe('waiting');
		tape.fill([es('Hola.')], false);
		expect(asked()).toBe('Hola.');
	});
});
