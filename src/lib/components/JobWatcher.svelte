<script lang="ts" generics="T">
	// Follows a job on the server and reloads the page's data when it ends. Without JavaScript the
	// page refreshes itself instead.
	import { invalidateAll } from '$app/navigation';
	import { follow } from '#lib/follow.ts';

	type Props = {
		job: { id: string } | null;
		url: string;
		/** Called with the progress, or null when there is none yet or the result has been loaded. */
		onprogress?: (progress: T | null) => void;
	};
	let { job, url, onprogress }: Props = $props();

	const RETRY_AFTER = 2000;
	const id = $derived(job?.id);

	$effect(() => {
		if (!id) return;
		const stop = new AbortController();
		follow<T>(url, stop.signal, (progress) => onprogress?.(progress))
			// The connection broke; the job itself goes on.
			.catch(() => new Promise((resolve) => setTimeout(resolve, RETRY_AFTER)))
			.then(async () => {
				if (stop.signal.aborted) return;
				await invalidateAll();
				onprogress?.(null);
			});
		return () => stop.abort();
	});
</script>

<svelte:head>
	{#if job}
		<noscript><meta http-equiv="refresh" content="3" /></noscript>
	{/if}
</svelte:head>
