<script lang="ts">
	// What is beside the text: a column where there is room for one, and otherwise a sheet that comes up
	// from the bottom.
	import type { Snippet } from 'svelte';

	type Props = {
		label: string;
		/** On a phone it is only there while it is open; the column is never empty. */
		isOpen?: boolean;
		/** Without a panel around it, where it is a column. */
		quiet?: boolean;
		class?: string;
		id?: string;
		element?: HTMLElement | undefined;
		onclose: () => void;
		children: Snippet;
	};
	let {
		label,
		isOpen = true,
		quiet = false,
		class: name,
		id,
		element = $bindable(),
		onclose,
		children
	}: Props = $props();
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section
	class={['beside', name, { quiet, closed: !isOpen }]}
	{id}
	aria-label={label}
	bind:this={element}
	onkeydown={(event) => event.key === 'Escape' && isOpen && onclose()}
>
	{@render children()}
</section>

<style>
	@keyframes arrive {
		from {
			opacity: 0;
			transform: translateY(1rem);
		}
	}

	.beside {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 0.8rem;
	}

	@media (max-width: 71.99rem) {
		.beside {
			position: fixed;
			inset: auto 0 0 var(--side);
			z-index: 4;
			max-width: 44rem;
			max-height: 62svh;
			margin-inline: auto;
			padding: 0 var(--gutter) calc(1rem + env(safe-area-inset-bottom));
			overflow-y: auto;
			overscroll-behavior: contain;
			border-radius: 1.6rem 1.6rem 0 0;
			background: var(--surface);
			box-shadow: 0 0 2.5rem #000b;
			animation: arrive 0.16s ease-out;
		}

		.closed {
			display: none;
		}
	}

	@media (min-width: 72rem) {
		.beside {
			position: sticky;
			top: 1.5rem;
			align-self: start;
			width: 21rem;
			max-height: calc(100svh - 3rem);
			margin-top: 1.5rem;
			padding: 0 1.25rem 1rem;
			overflow-y: auto;
			overscroll-behavior: contain;
			border-radius: var(--bubble-large);
			background: var(--surface);
		}

		.quiet {
			background: none;
		}
	}

	/* It cannot be opened then, so it comes after the text. */
	@media (max-width: 71.99rem) and (scripting: none) {
		.beside {
			position: static;
			display: grid;
			max-height: none;
			box-shadow: none;
			background: none;
			animation: none;
		}
	}
</style>
