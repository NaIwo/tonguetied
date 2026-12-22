<script lang="ts">
	// A page with a title, links next to it and, below another page, the way back.
	import type { Snippet } from 'svelte';

	type Props = {
		title: string;
		back?: { href: string; name: string };
		actions?: Snippet;
		children: Snippet;
	};
	let { title, back, actions, children }: Props = $props();
</script>

<main>
	{#if back}<a class="link back" href={back.href}>{back.name}</a>{/if}
	<div class="top">
		<h1 tabindex="-1">{title}</h1>
		{@render actions?.()}
	</div>
	{@render children()}
</main>

<style>
	main {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 1.75rem;
		width: min(100%, 52rem);
		margin-inline: auto;
		padding: 0.75rem var(--gutter) 5rem;
	}

	.top {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 1.5rem;
	}

	h1 {
		flex: 1 1 auto;
		margin: 0;
		font: 700 clamp(1.75rem, 6vw, 2.5rem) / 1.15 var(--display);
		letter-spacing: -0.015em;
		overflow-wrap: anywhere;
	}

	.back {
		justify-self: start;
		margin-bottom: -1.5rem;
		color: var(--muted);
	}

	.back::before {
		width: 0.5rem;
		height: 0.5rem;
		margin-right: 0.6rem;
		border: solid;
		border-width: 0 0 2px 2px;
		rotate: 45deg;
		content: '';
	}
</style>
