// Recordings to give to a judge in tests.
import { RATE, writeWav } from '../lib/wav.ts';

/** A tone, as loud as somebody who talks. */
export const recordingOf = (seconds: number, loudness = 0.2) =>
	writeWav(
		Float32Array.from({ length: seconds * RATE }, (_, at) => loudness * Math.sin((at / RATE) * 440 * 2 * Math.PI))
	);
