<script lang="ts">
	// What to read next, as a sheet of paper: the one large thing on top of Read. It is the paper that
	// texts are on, see `[text]/Paper.svelte`, with the pages that are still to come under it.
	import type { Snippet } from 'svelte';
	import Drawn from '#lib/components/Drawn.svelte';
	import type { Drawing } from '#lib/drawings.ts';

	type Props = {
		/** "Go on reading". */
		kicker: string;
		title: string;
		lang?: string | undefined;
		/** What it is about, where the title does not say it. */
		text?: string | undefined;
		/** "Story · 4 min". */
		detail: string;
		drawing: Drawing;
		/** How many pages there are under it. */
		under?: number;
		/** The button. */
		children: Snippet;
	};
	let { kicker, title, lang, text, detail, drawing, under = 0, children }: Props = $props();
	const id = $props.id();
</script>

<section class={['paper', { more: under > 0, many: under > 1 }]} aria-labelledby={id}>
	<div class="said">
		<p class="muted">{kicker}</p>
		<h2 {id} {lang} dir="auto">{title}</h2>
		{#if text}<p>{text}</p>{/if}
	</div>
	<Drawn name={drawing} />
	<p class="muted detail">{detail}</p>
	<div class="do">{@render children()}</div>
</section>

<style>
	section {
		--drawn: clamp(4.5rem, 24vw, 7rem);

		display: grid;
		grid-template: 'said drawn' 1fr 'detail do' auto / minmax(0, 1fr) auto;
		gap: 1.25rem 0.75rem;
		min-height: 14rem;
		padding: 1.4rem clamp(1.15rem, 5vw, 1.75rem);
		border-inline-start: 0.4rem solid var(--separator);
		border-radius: 0.35rem 2rem 2rem 0.35rem;
	}

	section > :global(svg) {
		grid-area: drawn;
		margin: -0.35rem -0.35rem 0 0;
	}

	.said {
		display: grid;
		align-content: start;
		gap: 0.35rem;
		overflow-wrap: anywhere;
	}

	h2 {
		font-size: clamp(1.75rem, 1.4rem + 1.6vw, 2.25rem);
		line-height: 1.1;
		hyphens: auto;
		hyphenate-limit-chars: 11 5 4;
	}

	.detail {
		align-self: end;
		padding-bottom: 0.9rem;
	}

	/* One or two more sheets, as many as anybody would count. */
	.more {
		margin-bottom: 0.5rem;
		box-shadow: 0 0.5rem 0 -0.2rem #bfb3a9;
	}

	.many {
		margin-bottom: 1rem;
		box-shadow:
			0 0.5rem 0 -0.2rem #bfb3a9,
			0 1rem 0 -0.45rem #857a73;
	}
</style>
