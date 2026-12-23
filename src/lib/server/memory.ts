/** What nobody has to be asked again. Only ever for a while, and until the app starts anew. */
export class Memory<Value> {
	#entries = new Map<string, { value: Value; until: number }>();
	get(name: string) {
		const entry = this.#entries.get(name);
		if (entry && entry.until > Date.now()) return entry.value;
		this.#entries.delete(name);
	}
	set(name: string, value: Value, time: number) {
		// The oldest comes first.
		for (const [other, { until }] of this.#entries)
			if (until <= Date.now() || this.#entries.size > 1000) this.#entries.delete(other);
		this.#entries.set(name, { value, until: Date.now() + time });
	}
	forget(start: string) {
		for (const name of this.#entries.keys()) if (name.startsWith(start)) this.#entries.delete(name);
	}
}
