<script lang="ts">
	// What is needed now and then, behind three dots. Holds buttons and links with the class `item`.
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';

	let { label = 'More', children }: { label?: string; children: Snippet } = $props();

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
	<div class="list">{@render children()}</div>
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

	.list :global(.item) {
		display: flex;
		align-items: center;
		width: 100%;
		min-height: 2.9rem;
		padding: 0.4rem 0.9rem;
		border: 0;
		border-radius: 0.95rem;
		background: none;
		color: var(--text);
		font: 600 1rem / 1.3 var(--body);
		text-align: start;
		text-decoration: none;
		overflow-wrap: anywhere;
		cursor: pointer;
	}

	.list :global(.item:hover) {
		background: var(--separator);
	}

	.list :global(.item.danger) {
		background: var(--accent);
		color: var(--on-accent);
	}

	.list :global(form) {
		display: contents;
	}
</style>
