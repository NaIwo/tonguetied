type Entry = { count: number; resetAt: number };

/**
 * Counts attempts per key in a fixed time window. Kept in memory: the app runs as one process,
 * and losing the counters on restart is harmless.
 */
export class RateLimiter {
	#entries = new Map<string, Entry>();
	#limit: number;
	#windowMs: number;
	#maxKeys: number;

	constructor(limit: number, windowMs: number, maxKeys = 10_000) {
		this.#limit = limit;
		this.#windowMs = windowMs;
		this.#maxKeys = maxKeys;
	}

	/** Records an attempt. Returns false when the key has used up its limit. */
	hit(key: string, now = Date.now()) {
		const entry = this.#entries.get(key);
		if (entry && entry.resetAt > now) {
			if (entry.count >= this.#limit) return false;
			entry.count++;
			return true;
		}
		this.#makeRoom(now);
		this.#entries.set(key, { count: 1, resetAt: now + this.#windowMs });
		return true;
	}

	reset(key: string) {
		this.#entries.delete(key);
	}

	#makeRoom(now: number) {
		if (this.#entries.size < this.#maxKeys) return;
		for (const [key, entry] of this.#entries) {
			if (entry.resetAt <= now) this.#entries.delete(key);
		}
		// Still full: drop the oldest key, so memory stays bounded.
		const oldest = this.#entries.keys().next();
		if (this.#entries.size >= this.#maxKeys && !oldest.done) this.#entries.delete(oldest.value);
	}
}
