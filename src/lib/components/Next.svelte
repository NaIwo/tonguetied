<script lang="ts">
	// What comes next in a place of the app speaks from a bubble, with the button for it.
	import type { Snippet } from 'svelte';

	type Props = {
		title: string;
		lang?: string;
		/** Where they have stopped. */
		detail?: string;
		/** Something else is what to press first. */
		small?: boolean;
		/** The button. */
		children: Snippet;
	};
	let { title, lang, detail, small = false, children }: Props = $props();
	const id = $props.id();
</script>

<section class={{ small }} aria-labelledby={id}>
	<h2 {id} {lang} dir="auto">{title}</h2>
	{#if detail}<p class="muted">{detail}</p>{/if}
	{@render children()}
</section>

<style>
	section {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: end;
		gap: 1.1rem;
		padding: clamp(1.25rem, 5vw, 2.25rem);
		border-radius: 2.4rem 2.4rem 2.4rem 0.4rem;
		background: var(--surface);
	}

	@media (min-width: 64rem) {
		section:not(.small) {
			min-height: 13rem;
		}
	}

	h2 {
		font-size: clamp(1.7rem, 8vw, 2.6rem);
		line-height: 1.1;
		overflow-wrap: anywhere;
	}

	p {
		margin-top: -0.6rem;
	}

	.small {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		padding-block: 1.1rem;
		border-radius: var(--bubble-large);
	}

	.small h2 {
		flex: 1 1 9rem;
		font-size: 1.35rem;
		line-height: 1.25;
	}
</style>
