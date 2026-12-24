// A microphone that stays open for a whole conversation. Nothing it hears is kept for longer than somebody
// may still need the beginning of it, and nothing leaves the browser from here.
import capture from './capture.worklet.js?url';
import { MOMENT, momentOf, type Moment } from './moment.ts';
import { RECORDING_MAX } from './pronunciation.ts';
import { getMicrophone, RecorderError, type Take } from './recorder.ts';
import { RATE, writeWav } from './wav.ts';

export type OpenMic = {
	/** What was heard between two points in time, in seconds since it was opened. */
	take: (from: number, to: number) => Promise<Take>;
	close: () => void;
};
type Options = {
	/** Called with every moment, and when it was over, in seconds since it was opened. */
	onmoment: (moment: Moment, at: number) => void;
	/** Something else has taken the microphone away, such as a call. */
	onend: () => void;
};

/** How much is kept, in moments. */
const KEPT = Math.ceil((RECORDING_MAX + 5) / MOMENT);
/** Without a tap, some browsers let nothing begin. In milliseconds. */
const PATIENCE = 4000;

/** What Safari has for telling a phone what the sound of a page is for. */
type AudioSession = { type: 'auto' | 'play-and-record' };
const setSession = (type: AudioSession['type']) => {
	const { audioSession } = navigator as Navigator & { audioSession?: AudioSession };
	if (audioSession) audioSession.type = type;
};

/** Throws a RecorderError. */
export async function openMic({ onmoment, onend }: Options): Promise<OpenMic> {
	setSession('play-and-record');
	// The teacher would interrupt itself otherwise.
	const stream = await getMicrophone(true).catch((error) => {
		setSession('auto');
		throw error;
	});
	const context = new AudioContext();
	/** Nobody touches the screen now, and a phone that goes to sleep takes the microphone with it. */
	const light = navigator.wakeLock?.request('screen').catch(() => null);
	let isOpen = true;
	const close = () => {
		if (!isOpen) return;
		isOpen = false;
		void light?.then((lock) => lock?.release());
		for (const track of stream.getTracks()) track.stop();
		context.close().catch(() => {});
		setSession('auto');
	};
	const lose = () => {
		if (!isOpen) return;
		close();
		onend();
	};

	try {
		const { sampleRate } = context;
		const length = Math.round(sampleRate * MOMENT);
		const heard: Float32Array[] = [];
		/** How many moments there were before those. */
		let gone = 0;
		const hasBegun = Promise.withResolvers<void>();

		context.resume().catch(() => {});
		await context.audioWorklet.addModule(capture);
		const node = new AudioWorkletNode(context, 'capture', { processorOptions: { length } });
		node.port.onmessage = ({ data }: MessageEvent<Float32Array>) => {
			if (!isOpen) return;
			hasBegun.resolve();
			heard.push(data);
			if (heard.length > KEPT) {
				heard.shift();
				gone++;
			}
			onmoment(momentOf(data, sampleRate), (gone + heard.length) * MOMENT);
		};
		// It makes no sound, but some browsers only run what leads somewhere.
		context.createMediaStreamSource(stream).connect(node).connect(context.destination);
		const late = new Promise((_, fail) => setTimeout(fail, PATIENCE, new RecorderError('failed')));
		await Promise.race([hasBegun.promise, late]);

		for (const track of stream.getTracks()) track.addEventListener('ended', lose);
		context.addEventListener('statechange', () => {
			if (context.state !== 'running') lose();
		});

		return {
			async take(from, to) {
				const index = (seconds: number) => Math.max(0, Math.round(seconds / MOMENT) - gone);
				const parts = heard.slice(index(from), index(to));
				const samples = await convert(parts, length, sampleRate);
				return { wav: new Blob([writeWav(samples)], { type: 'audio/wav' }), seconds: samples.length / RATE };
			},
			close
		};
	} catch (error) {
		close();
		throw error instanceof RecorderError ? error : new RecorderError('failed');
	}
}

/** As one piece, and at the rate of a recording. */
async function convert(parts: Float32Array[], length: number, rate: number) {
	const seconds = Math.min(RECORDING_MAX, (parts.length * length) / rate);
	if (!seconds) return new Float32Array();
	const context = new OfflineAudioContext(1, Math.floor(seconds * RATE), RATE);
	const buffer = context.createBuffer(1, parts.length * length, rate);
	parts.forEach((part, index) => buffer.copyToChannel(part as Float32Array<ArrayBuffer>, 0, index * length));
	const source = context.createBufferSource();
	source.buffer = buffer;
	source.connect(context.destination);
	source.start();
	return (await context.startRendering()).getChannelData(0);
}
