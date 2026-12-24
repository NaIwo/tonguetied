// What a moment of sound is like: how loud, and whether there is a voice in it. Doors, keys and coughs are
// loud, too, but only what vibrates repeats itself a hundred times a second or more.

/** How long a moment is, in seconds. Two waves of the lowest voice have to fit in it. */
export const MOMENT = 0.04;

export type Moment = {
	/** From 0 to 1, see `levelOf`. */
	level: number;
	hasVoice: boolean;
};

/** How loud speech looks: next to nothing is 0, and normal speech is well above the middle. */
export function levelOf(samples: Float32Array) {
	const power = samples.reduce((sum, sample) => sum + sample * sample, 0) / (samples.length || 1);
	const decibels = 10 * Math.log10(power || 1e-12);
	return Math.max(0, Math.min(1, (decibels + 60) / 50));
}

/** Enough to tell how high a voice is, and quick to look through. */
const COARSE = 8000;
/** From a deep man to a child. */
const [LOWEST, HIGHEST] = [70, 400];
/** How much one wave is like the next. Noise stays below a third, vowels are close to 1. */
const ALIKE = 0.55;

export const momentOf = (samples: Float32Array, rate: number): Moment => ({
	level: levelOf(samples),
	hasVoice: repeats(samples, rate) > ALIKE
});

/** How much a sound is like itself a wave later, for the pitch where that is most, from 0 to 1. */
export function repeats(samples: Float32Array, rate: number) {
	const step = Math.max(1, Math.round(rate / COARSE));
	const coarse = new Float32Array(Math.floor(samples.length / step));
	let sum = 0;
	for (let at = 0; at < coarse.length; at++) {
		let part = 0;
		for (let next = 0; next < step; next++) part += samples[at * step + next] ?? 0;
		sum += coarse[at] = part / step;
	}
	// A microphone may be off centre, which is like itself all the time.
	const mean = sum / (coarse.length || 1);
	for (let at = 0; at < coarse.length; at++) coarse[at] = (coarse[at] ?? 0) - mean;
	let most = 0;
	// Only what goes down and comes back is a wave. A hum that is lower than any voice just goes down.
	let isDown = false;
	const [shortest, longest] = [HIGHEST, LOWEST].map((pitch) => Math.round(rate / step / pitch)) as [number, number];
	for (let lag = 1; lag <= Math.min(longest, coarse.length / 2); lag++) {
		let [both, first, second] = [0, 0, 0];
		for (let at = 0; at + lag < coarse.length; at++) {
			const [one, other] = [coarse[at] ?? 0, coarse[at + lag] ?? 0];
			both += one * other;
			first += one * one;
			second += other * other;
		}
		const alike = both / (Math.sqrt(first * second) || 1);
		isDown ||= alike < ALIKE;
		if (isDown && lag >= shortest) most = Math.max(most, alike);
	}
	return most;
}
