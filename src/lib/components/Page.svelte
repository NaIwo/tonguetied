<script lang="ts">
	// A page: its title, the way back when it is below another one, and what can be done here.
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import { MODES } from '#lib/modes.ts';
	import { trail } from '#lib/trail.svelte.ts';
	import Icon from './Icon.svelte';

	type Props = {
		title: string;
		titleLang?: string;
		/** What this place is for, in a sentence. */
		lead?: string;
		/** The page above it. The arrow goes there unless they have come from somewhere else. */
		back?: { href: string; name: string };
		actions?: Snippet;
		/** For something that is read or filled in from top to bottom. */
		narrow?: boolean;
		/** Narrow and in the middle, for one thing at a time. */
		centered?: boolean;
		/** As high as the screen, for something that stays at the bottom of it. */
		filled?: boolean;
		/** What is below the title needs the room more. */
		small?: boolean;
		/** What is on the page brings its own `h1`, as the first page of a book does. */
		untitled?: boolean;
		children: Snippet;
	};
	let {
		title,
		titleLang,
		lead,
		back,
		actions,
		narrow,
		centered,
		filled,
		small,
		untitled,
		children
	}: Props = $props();

	const way = $derived(back && (trail.last ?? back));
	/** A phone has these places not in its menu but on Today. */
	const isOffMenu = $derived(
		MODES.some(({ href, onlyWide }) => onlyWide && href === page.url.pathname)
	);
</script>

<main class={{ narrow, centered, filled, small, untitled, led: lead }}>
	<div class="top">
		{#if way}
			<a class="round" href={way.href} aria-label={way.name}><Icon name="back" /></a>
		{:else if isOffMenu}
			<a class="round on-phone" href="/today" aria-label="Today"><Icon name="back" /></a>
		{/if}
		{#if !untitled}<h1 tabindex="-1" lang={titleLang} dir="auto">{title}</h1>{/if}
		{#if actions}<div class="actions">{@render actions()}</div>{/if}
	</div>
	{#if lead}<p class="muted lead">{lead}</p>{/if}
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

	/* A place of the app, whose parts need more air between them. */
	.led {
		gap: 2rem;
	}

	.lead {
		max-width: 42rem;
		margin-top: -2rem;
		text-wrap: pretty;
	}

	.untitled .top {
		margin-bottom: -0.75rem;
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

	.filled {
		display: flex;
		flex-direction: column;
		min-height: 100dvh;
		padding-bottom: 0;
	}

	.small h1 {
		flex-basis: 4rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	@media (max-width: 63.99rem), (max-height: 42rem) {
		.small {
			gap: 0.75rem;
		}

		.small .top {
			min-height: 3.5rem;
			padding-block: 0.25rem;
		}

		.small h1 {
			font-size: 1.3rem;
		}
	}

	.actions {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		margin-inline-start: auto;
	}

	@media (min-width: 64rem) {
		.on-phone {
			display: none;
		}

		.top {
			min-height: 5.5rem;
			padding-top: 1.5rem;
		}

		.led {
			gap: 2.25rem;
		}

		.lead {
			margin-top: -2.5rem;
		}
	}
</style>
