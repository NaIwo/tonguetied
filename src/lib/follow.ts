export type JobEvent<T> = { progress: T | null } | { done: true };

/** Reads the progress of a job on the server until it is finished, or cannot be seen any more. */
export async function follow<T>(url: string, signal: AbortSignal, onProgress: (progress: T | null) => void) {
	const response = await fetch(url, { signal });
	// Signed out or deleted. Asking again would not help.
	if (response.redirected || response.status === 404) return;
	if (!response.ok || !response.body) throw new Error(`${url}: ${response.status}`);
	const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
	let rest = '';
	for (;;) {
		const { value, done } = await reader.read();
		if (done) return;
		const lines = (rest + value).split('\n');
		rest = lines.pop() ?? '';
		for (const line of lines) {
			const event: JobEvent<T> = JSON.parse(line);
			if ('progress' in event) onProgress(event.progress);
		}
	}
}
