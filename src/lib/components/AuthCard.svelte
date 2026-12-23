<script lang="ts">
	import type { Snippet } from 'svelte';
	import Logo from './Logo.svelte';

	let { title, children, footer }: { title: string; children: Snippet; footer: Snippet } = $props();
</script>

<svelte:head>
	<title>{title} – Tonguetied</title>
</svelte:head>

<div class="page">
	<header><Logo /></header>
	<main>
		<div class="card">
			<h1>{title}</h1>
			{@render children()}
		</div>
		<p>{@render footer()}</p>
	</main>
</div>

<style>
	.page {
		min-height: 100svh;
		display: grid;
		grid-template-rows: auto 1fr;
		grid-template-columns: minmax(0, 1fr);
	}

	header {
		padding: 1rem var(--gutter);
	}

	main {
		width: min(100%, 31rem);
		margin: auto;
		padding: 1rem 1.25rem 4rem;
	}

	/* The card is a speech bubble: one square corner is its tail. */
	.card {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.75rem;
		padding: clamp(1.5rem, 6vw, 2.75rem);
		border-radius: var(--bubble-large);
		background: var(--surface);
	}

	h1 {
		font-size: clamp(1.5rem, 6vw, 2rem);
	}

	p {
		margin-top: 0.75rem;
	}

	/* Room for a finger. */
	p :global(a) {
		display: inline-block;
		padding: 0.6rem 0.4rem;
	}
</style>
