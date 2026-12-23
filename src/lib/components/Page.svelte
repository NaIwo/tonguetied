<script lang="ts">
	// A page: its title, the way back when it is below another one, and what can be done here.
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';

	type Props = {
		title: string;
		titleLang?: string;
		back?: { href: string; name: string };
		actions?: Snippet;
		/** For something that is read or filled in from top to bottom. */
		narrow?: boolean;
		/** Narrow and in the middle, for one thing at a time. */
		centered?: boolean;
		children: Snippet;
	};
	let { title, titleLang, back, actions, narrow, centered, children }: Props = $props();
</script>

<main class={{ narrow, centered }}>
	<div class="top">
		{#if back}
			<a class="round" href={back.href} aria-label={back.name}><Icon name="back" /></a>
		{/if}
		<h1 tabindex="-1" lang={titleLang} dir="auto">{title}</h1>
		{#if actions}<div class="actions">{@render actions()}</div>{/if}
	</div>
	{@render children()}
</main>

<style>
	main {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 1.5rem;
		width: min(100%, 64rem + 2 * var(--gutter));
		margin-inline: auto;
		padding: 0 var(--gutter) calc(3rem + var(--tabs));
	}

	.narrow,
	.centered {
		width: min(100%, 42rem + 2 * var(--gutter));
	}

	/* Next to the menu, all titles start in the same place. */
	.narrow {
		margin-inline-start: var(--indent, auto);
	}

	.top {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.75rem;
		min-height: 4.25rem;
		padding-block: 0.6rem;
	}

	/* The arrow hangs into the margin, so that titles start where the text does. */
	.round {
		margin-inline: -0.75rem -0.5rem;
	}

	h1 {
		flex: 1 1 5rem;
		font-size: clamp(1.6rem, 6vw, 2.25rem);
		line-height: 1.15;
	}

	.actions {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		margin-inline-start: auto;
	}

	@media (min-width: 64rem) {
		.top {
			min-height: 5.5rem;
			padding-top: 1.5rem;
		}
	}
</style>
