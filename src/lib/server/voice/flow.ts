// A sound that is still coming, as a conversation cannot wait for the end of it. Everybody who asks for it
// gets it from the beginning. It is taken in to its end even if nobody listens any more, as it is paid for.

/** In bytes. */
const ENOUGH = 4;

export class Flow {
	#parts: Uint8Array[] = [];
	#news = Promise.withResolvers<void>();
	#isOver = false;
	/** All of it. Fails if it breaks off. */
	readonly whole: Promise<Buffer>;

	private constructor(reader: ReadableStreamDefaultReader<Uint8Array>, first: Uint8Array) {
		this.#parts.push(first);
		this.whole = this.#take(reader);
		// Whoever listens hears of it, too.
		this.whole.catch(() => {});
	}

	/** As soon as enough has come to see that it is a sound. Fails if it is none. */
	static async of(source: ReadableStream<Uint8Array>, isSound: (start: Buffer) => boolean) {
		const reader = source.getReader();
		let start = Buffer.alloc(0);
		while (start.length < ENOUGH) {
			const { done, value } = await reader.read();
			if (done) break;
			start = Buffer.concat([start, value]);
		}
		if (isSound(start)) return new Flow(reader, start);
		void reader.cancel().catch(() => {});
		throw new Error(`This is not a sound: ${start.length} bytes`);
	}

	async #take(reader: ReadableStreamDefaultReader<Uint8Array>) {
		try {
			for (;;) {
				const { done, value } = await reader.read();
				if (done) break;
				this.#parts.push(value);
				this.#tell();
			}
			return Buffer.concat(this.#parts);
		} finally {
			this.#isOver = true;
			this.#tell();
		}
	}
	#tell() {
		this.#news.resolve();
		this.#news = Promise.withResolvers();
	}

	/** From the beginning. It breaks off where the sound does. */
	read(): ReadableStream<Uint8Array> {
		let at = 0;
		return new ReadableStream({
			pull: async (controller) => {
				while (at >= this.#parts.length && !this.#isOver) await this.#news.promise;
				const part = this.#parts[at++];
				if (part) return controller.enqueue(part);
				await this.whole.then(
					() => controller.close(),
					(error) => controller.error(error)
				);
			}
		});
	}
}
