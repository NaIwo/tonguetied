<script lang="ts">
	// What a place of the app is for speaks from a bubble: what comes next, and the button for it.
	import type { Snippet } from 'svelte';

	type Props = { title: string; pending: boolean; error?: string; children?: Snippet };
	let { title, pending, error, children }: Props = $props();
	const id = $props.id();
</script>

<section aria-labelledby={id}>
	<h2 {id}>{title}</h2>
	{@render children?.()}
	<button class="button wide">{pending ? 'Starting…' : 'Start'}</button>
	{#if error}<p class="error" role="alert">{error}</p>{/if}
</section>

<style>
	section {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: end;
		justify-items: start;
		gap: 1.1rem;
		min-height: 13rem;
		padding: clamp(1.25rem, 5vw, 2.25rem);
		border-radius: 2.4rem 2.4rem 2.4rem 0.4rem;
		background: var(--surface);
	}

	h2 {
		font-size: clamp(1.7rem, 8vw, 2.6rem);
		line-height: 1.1;
	}
</style>
