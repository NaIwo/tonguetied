// Records what somebody says, as a WAV that every judge can read. It never leaves the browser from here.
import { RECORDING_MAX } from './pronunciation.ts';
import { RATE, writeWav } from './wav.ts';

export type RecorderProblem =
	/** The page did not come over https, where browsers have no microphone. */
	| 'insecure'
	| 'refused'
	| 'missing'
	/** Something else has the microphone. */
	| 'taken'
	| 'failed';

export class RecorderError extends Error {
	problem: RecorderProblem;
	constructor(problem: RecorderProblem) {
		super(`The recorder: ${problem}`);
		this.problem = problem;
	}
}

const PROBLEMS: Record<string, RecorderProblem> = {
	NotAllowedError: 'refused',
	SecurityError: 'refused',
	NotFoundError: 'missing',
	OverconstrainedError: 'missing',
	NotReadableError: 'taken',
	AbortError: 'taken'
};
const problemOf = (error: unknown) =>
	new RecorderError(PROBLEMS[error instanceof Error ? error.name : ''] ?? 'failed');

export type Take = { wav: Blob; seconds: number };
export type Recording = {
	/** Ends it. Nobody is listened to any more once this is called. */
	stop: () => Promise<Take>;
	/** Ends it and forgets it. */
	cancel: () => void;
};

type Options = {
	/** How loud it is, from 0 to 1, about as often as the screen changes. */
	onlevel?: (level: number) => void;
	/** The longest time is over. What there is waits for `stop`. */
	onfull?: () => void;
};

/** How loud speech looks: next to nothing is 0, and normal speech is well above the middle. */
export function levelOf(samples: Float32Array) {
	const power = samples.reduce((sum, sample) => sum + sample * sample, 0) / (samples.length || 1);
	const decibels = 10 * Math.log10(power || 1e-12);
	return Math.max(0, Math.min(1, (decibels + 60) / 50));
}

/** Call it right in the tap. Throws a RecorderError. */
export async function startRecording({ onlevel, onfull }: Options = {}): Promise<Recording> {
	if (!window.isSecureContext) throw new RecorderError('insecure');
	if (!navigator.mediaDevices?.getUserMedia || !('MediaRecorder' in window))
		throw new RecorderError('failed');
	// What makes a call pleasant takes away the ends of words.
	const audio = { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true };
	const stream = await navigator.mediaDevices.getUserMedia({ audio }).catch((error) => {
		throw problemOf(error);
	});
	let context: AudioContext | null = null;
	let timer: ReturnType<typeof setTimeout> | undefined;
	let frame = 0;
	/** Also makes the light of the microphone go out, and lets a phone play loudly again. */
	const release = () => {
		clearTimeout(timer);
		cancelAnimationFrame(frame);
		for (const track of stream.getTracks()) track.stop();
		context?.close().catch(() => {});
		context = null;
	};

	try {
		const recorder = new MediaRecorder(stream, { audioBitsPerSecond: 128_000 });
		const parts: Blob[] = [];
		const ended = new Promise<void>((resolve) => {
			recorder.ondataavailable = ({ data }) => parts.push(data);
			recorder.onstop = () => resolve();
		});
		const end = () => {
			if (recorder.state !== 'inactive') recorder.stop();
			release();
		};
		recorder.start();
		timer = setTimeout(() => {
			end();
			onfull?.();
		}, RECORDING_MAX * 1000);

		if (onlevel) {
			context = new AudioContext();
			// It may be asleep, as the tap was before the question about the microphone.
			context.resume().catch(() => {});
			const analyser = context.createAnalyser();
			context.createMediaStreamSource(stream).connect(analyser);
			const samples = new Float32Array(analyser.fftSize);
			const look = () => {
				// First, as whoever hears the level may end the recording, and this with it.
				frame = requestAnimationFrame(look);
				analyser.getFloatTimeDomainData(samples);
				onlevel(levelOf(samples));
			};
			look();
		}

		return {
			async stop() {
				end();
				await ended;
				return toTake(new Blob(parts));
			},
			cancel: end
		};
	} catch (error) {
		release();
		throw problemOf(error);
	}
}

/** Whatever this browser records, as a WAV. */
async function toTake(recorded: Blob): Promise<Take> {
	if (!recorded.size) return { wav: new Blob([writeWav(new Float32Array())]), seconds: 0 };
	// Decoding also brings it to the rate of the context.
	const context = new OfflineAudioContext(1, 1, RATE);
	const sound = await recorded
		.arrayBuffer()
		.then((bytes) => context.decodeAudioData(bytes))
		.catch(() => {
			throw new RecorderError('failed');
		});
	const samples = new Float32Array(Math.min(sound.length, RECORDING_MAX * RATE));
	const count = sound.numberOfChannels;
	for (let channel = 0; channel < count; channel++) {
		const all = sound.getChannelData(channel);
		for (let at = 0; at < samples.length; at++) samples[at] = (samples[at] ?? 0) + (all[at] ?? 0) / count;
	}
	return {
		wav: new Blob([writeWav(samples)], { type: 'audio/wav' }),
		seconds: samples.length / RATE
	};
}
