// Runs next to the sound of the page and passes on what the microphone hears, a moment at a time. Browsers
// load it on its own, so it is plain JavaScript and imports nothing.
// @ts-nocheck: what there is besides a page is not known to TypeScript.
registerProcessor(
	'capture',
	class extends AudioWorkletProcessor {
		constructor({ processorOptions: { length } }) {
			super();
			this.moment = new Float32Array(length);
			this.at = 0;
		}
		process([input]) {
			for (const sample of input?.[0] ?? []) {
				this.moment[this.at++] = sample;
				if (this.at < this.moment.length) continue;
				this.port.postMessage(this.moment);
				this.at = 0;
			}
			return true;
		}
	}
);
