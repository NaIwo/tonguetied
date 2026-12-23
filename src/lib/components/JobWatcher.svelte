<script lang="ts" generics="T">
	// Follows a job on the server and reloads the page's data when it ends. Without JavaScript the
	// page refreshes itself instead.
	import { invalidateAll } from '$app/navigation';
	import { follow } from '#lib/follow.ts';

	type Props = {
		job: { id: string } | null;
		url: string;
		/** Not where somebody without JavaScript may be filling in a form. */
		refresh?: boolean;
		/** Called with the progress, or null when there is none yet and when the job is over. */
		onprogress?: (progress: T | null) => void;
	};
	let { job, url, refresh = true, onprogress }: Props = $props();

	const RETRY_AFTER = 2000;
	const id = $derived(job?.id);
	/** Or it would begin again with everything that is new on the page. */
	const address = $derived(url);

	async function watch(signal: AbortSignal) {
		for (;;) {
			try {
				await follow<T>(address, signal, (progress) => onprogress?.(progress));
				return await invalidateAll();
			} catch {
				// The connection broke, as when a phone is locked. The job itself goes on.
				await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER));
			}
			if (signal.aborted) return;
		}
	}

	$effect(() => {
		if (!id) return;
		const stop = new AbortController();
		void watch(stop.signal);
		return () => {
			stop.abort();
			onprogress?.(null);
		};
	});
</script>

<svelte:head>
	{#if job && refresh}
		<noscript><meta http-equiv="refresh" content="3" /></noscript>
	{/if}
</svelte:head>
