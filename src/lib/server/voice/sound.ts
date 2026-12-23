/** A tenth of a second at 64 kbit/s. Nothing that is said is shorter. */
const TINY = 800;

/** Makes sure that this is an MP3 with something in it, as whatever is kept is heard for months. */
export function asSound(bytes: Buffer) {
	const isMp3 = bytes.subarray(0, 3).toString('latin1') === 'ID3' || (bytes[0] === 0xff && (bytes[1] ?? 0) >= 0xe0);
	if (!isMp3 || bytes.length < TINY) throw new Error(`This is not a sound: ${bytes.length} bytes`);
	return bytes;
}
