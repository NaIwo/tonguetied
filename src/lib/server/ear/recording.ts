// What can be told about a recording before anybody listens to it, so that silence costs nothing.
import { RECORDING_MAX } from '../../pronunciation.ts';
import { RATE, readWav, writeWav } from '../../wav.ts';

const SHORTEST = 0.3;
/** Of the loudest moment, where 1 is as loud as it can be. A whisper into a phone is well above. */
const QUIET = 0.003;
const MOMENT = RATE / 50;

export type Recorded = { wav: Uint8Array<ArrayBuffer>; seconds: number };

/** Null if it is no recording from this app. */
export function readRecording(bytes: Uint8Array): Recorded | 'short' | 'quiet' | null {
	const samples = readWav(bytes);
	const seconds = (samples?.length ?? 0) / RATE;
	if (!samples || seconds > RECORDING_MAX) return null;
	if (seconds < SHORTEST) return 'short';
	let loudest = 0;
	for (let at = 0; at < samples.length; at += MOMENT) {
		const moment = samples.subarray(at, at + MOMENT);
		const power = moment.reduce((sum, sample) => sum + (sample / 0x8000) ** 2, 0) / moment.length;
		loudest = Math.max(loudest, Math.sqrt(power));
	}
	// Written again, so that nothing else goes along that a file can have in it.
	return loudest < QUIET ? 'quiet' : { wav: writeWav(samples), seconds };
}
