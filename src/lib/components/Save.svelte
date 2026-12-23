<script lang="ts">
	// The button of a form with something to write in it. It is quiet until there is something to
	// send, so that of several on one page only the one that is needed stands out.
	type Props = {
		label: string;
		/** What it says while it is at work. */
		busy?: string;
		pending: boolean;
		saved?: boolean;
	};
	let { label, busy = 'Saving…', pending, saved = false }: Props = $props();

	let button: HTMLButtonElement;
	let hasNews = $state(false);
	/** What was in the fields when nothing was new. */
	let before = '';

	const read = () => JSON.stringify([...new FormData(button.form ?? undefined)]);

	function settle() {
		before = read();
		hasNews = false;
	}

	$effect(() => {
		const { form } = button;
		settle();
		const compare = () => (hasNews = read() !== before);
		// The fields are only empty after the event.
		const reset = () => setTimeout(() => button?.isConnected && settle());
		form?.addEventListener('input', compare);
		form?.addEventListener('reset', reset);
		return () => {
			form?.removeEventListener('input', compare);
			form?.removeEventListener('reset', reset);
		};
	});
	$effect(() => {
		if (saved && !pending) settle();
	});
</script>

<div>
	<button class={['button', { quiet: !hasNews }]} bind:this={button}>{pending ? busy : label}</button>
	<p role="status">{saved && !hasNews ? 'Saved' : ''}</p>
</div>

<style>
	div {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem 1.25rem;
	}

	p {
		color: var(--success);
		font-weight: 600;
	}
</style>
