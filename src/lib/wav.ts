// Recordings as they go to a judge: 16 kHz, one channel, 16 bit. Written in the browser, read on the server.
import { RECORDING_MAX } from './pronunciation.ts';

export const RATE = 16_000;
const HEADER = 44;
const BYTES = 2;
/** The longest recording. */
export const RECORDING_BYTES = HEADER + RECORDING_MAX * RATE * BYTES;

/** From samples between -1 and 1. */
export function writeWav(samples: Float32Array | Int16Array) {
	const bytes = new Uint8Array(HEADER + samples.length * BYTES);
	const view = new DataView(bytes.buffer);
	const write = (at: number, name: string) =>
		[...name].forEach((letter, index) => view.setUint8(at + index, letter.charCodeAt(0)));
	write(0, 'RIFF');
	view.setUint32(4, bytes.length - 8, true);
	write(8, 'WAVEfmt ');
	view.setUint32(16, 16, true);
	view.setUint16(20, 1, true);
	view.setUint16(22, 1, true);
	view.setUint32(24, RATE, true);
	view.setUint32(28, RATE * BYTES, true);
	view.setUint16(32, BYTES, true);
	view.setUint16(34, 8 * BYTES, true);
	write(36, 'data');
	view.setUint32(40, samples.length * BYTES, true);
	const isWhole = samples instanceof Int16Array;
	samples.forEach((sample, index) => {
		const value = isWhole ? sample : Math.round(Math.max(-1, Math.min(1, sample)) * 0x7fff);
		view.setInt16(HEADER + index * BYTES, value, true);
	});
	return bytes;
}

/** The samples, or null if it is anything else than what `writeWav` makes. */
export function readWav(bytes: Uint8Array): Int16Array | null {
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	const name = (at: number) => String.fromCharCode(...bytes.subarray(at, at + 4));
	if (bytes.length < 12 || name(0) !== 'RIFF' || name(8) !== 'WAVE') return null;
	let isRight = false;
	for (let at = 12; at + 8 <= bytes.length; ) {
		const size = view.getUint32(at + 4, true);
		const start = at + 8;
		if (name(at) === 'fmt ' && size >= 16 && start + 16 <= bytes.length)
			isRight =
				view.getUint16(start, true) === 1 &&
				view.getUint16(start + 2, true) === 1 &&
				view.getUint32(start + 4, true) === RATE &&
				view.getUint16(start + 14, true) === 8 * BYTES;
		if (name(at) === 'data') {
			if (!isRight) return null;
			const count = Math.floor(Math.min(size, bytes.length - start) / BYTES);
			return Int16Array.from({ length: count }, (_, index) => view.getInt16(start + index * BYTES, true));
		}
		// Every part takes an even number of bytes.
		at = start + size + (size % 2);
	}
	return null;
}
