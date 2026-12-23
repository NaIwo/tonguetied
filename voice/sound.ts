// Makes a text ready for the model, and what comes out of it ready to be listened to.

/** In a row of sentences as short as "Sí. No. Vale." the model swallows some of them. */
const SHORT = 20;
/** Longer ones are said in several goes, so that it shows whether the model gets on. */
const PART_MAX = 300;

/** The parts of a text to be read one by one: whatever is next to a very short sentence. */
export function partsOf(text: string, language: string) {
	const parts: string[] = [];
	let wasShort = true;
	for (const { segment } of new Intl.Segmenter(language, { granularity: 'sentence' }).segment(text)) {
		const isShort = segment.trim().length < SHORT;
		const isFull = (parts.at(-1)?.length ?? 0) + segment.length > PART_MAX;
		if (parts.length && !isShort && !wasShort && !isFull) parts[parts.length - 1] += segment;
		else if (/[\p{L}\p{N}]/u.test(segment)) parts.push(segment);
		else if (parts.length) parts[parts.length - 1] += segment;
		else continue;
		wasShort = isShort;
	}
	return parts.map((part) => part.trim());
}

/** Puts sounds one after another. */
export function join(sounds: Float32Array[]) {
	const all = new Float32Array(sounds.reduce((sum, { length }) => sum + length, 0));
	let at = 0;
	for (const sound of sounds) {
		all.set(sound, at);
		at += sound.length;
	}
	return all;
}

/** Anything quieter is not speech. Of a full scale of 1. */
const QUIET = 0.01;
/** The model leaves half a second before and after every line, which is long to wait for a word. */
const BEFORE = 0.05;
const AFTER = 0.15;
/** All voices and lines are about as loud as each other, and nothing is cut off at the top. */
const LOUDNESS = 0.1;
const PEAK = 0.95;

/** The same speech, without the silence around it and as loud as all the others. */
export function finish(samples: Float32Array, sampleRate: number) {
	const window = Math.round(sampleRate / 100);
	let first = -1;
	let last = 0;
	let sum = 0;
	let loud = 0;
	let peak = 0;
	for (let start = 0; start < samples.length; start += window) {
		const part = samples.subarray(start, start + window);
		let power = 0;
		for (const sample of part) {
			power += sample * sample;
			peak = Math.max(peak, Math.abs(sample));
		}
		if (Math.sqrt(power / part.length) < QUIET) continue;
		if (first < 0) first = start;
		last = start + part.length;
		sum += power;
		loud += part.length;
	}
	if (first < 0) return null;

	const gain = Math.min(LOUDNESS / Math.sqrt(sum / loud), PEAK / peak);
	return samples
		.subarray(
			Math.max(0, first - Math.round(BEFORE * sampleRate)),
			Math.min(samples.length, last + Math.round(AFTER * sampleRate))
		)
		.map((sample) => sample * gain);
}
