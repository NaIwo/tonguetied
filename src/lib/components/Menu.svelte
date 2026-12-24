<script lang="ts">
	// What is needed now and then, behind three dots. Holds buttons and links with the class `item`. How
	// something is set goes behind its name, as `<small>`.
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';

	type Props = {
		label?: string;
		/** What it is for: "For everything in Practice". */
		title?: string;
		children: Snippet;
	};
	let { label = 'More', title, children }: Props = $props();

	let menu = $state<HTMLDetailsElement>();
	let isOpen = $state(false);

	function onkeydown(event: KeyboardEvent) {
		if (event.key !== 'Escape' || !isOpen) return;
		isOpen = false;
		menu?.querySelector('summary')?.focus();
	}
	function onclick({ target }: MouseEvent) {
		if (!(target instanceof Element) || !menu) return;
		// Nested ones, such as "Delete", open inside of the menu.
		if (!menu.contains(target) || target.closest('.item:not(summary)')) isOpen = false;
	}
</script>

<svelte:document {onkeydown} {onclick} />

<details class="menu" bind:this={menu} bind:open={isOpen}>
	<summary class="round" aria-label={label}><Icon name="more" /></summary>
	<div class="list">
		{#if title}<p class="muted">{title}</p>{/if}
		{@render children()}
	</div>
</details>

<style>
	.menu {
		position: relative;
	}

	.menu > summary {
		display: grid;
	}

	.menu[open] > summary {
		background: var(--raised);
		color: var(--text);
	}

	.list {
		position: absolute;
		z-index: 5;
		top: calc(100% + 0.4rem);
		right: 0;
		display: grid;
		width: max-content;
		min-width: 13rem;
		max-width: min(20rem, 100vw - 2 * var(--gutter));
		padding: 0.4rem;
		border-radius: 1.3rem 0.3rem 1.3rem 1.3rem;
		background: var(--raised);
		box-shadow: var(--shadow);
	}

	p {
		padding: 0.55rem 0.9rem 0.35rem;
		font-size: 0.95rem;
	}

	.list :global(.item) {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.2rem 1.25rem;
		width: 100%;
		min-height: 2.9rem;
		padding: 0.4rem 0.9rem;
		border-radius: 0.95rem;
		font: 600 1rem / 1.3 var(--body);
		text-align: start;
		text-decoration: none;
		overflow-wrap: anywhere;
		cursor: pointer;
	}

	.list :global(.item:not(.danger)) {
		border: 0;
		background: none;
		color: var(--text);
	}

	.list :global(.item > small) {
		font-size: inherit;
		font-weight: 500;
		white-space: nowrap;
	}

	.list :global(.item:not(.danger):hover) {
		background: var(--separator);
	}

	.list :global(form) {
		display: contents;
	}
</style>
