<script lang="ts">
	// Something that can be written for them, as a small book.
	import Drawn from '#lib/components/Drawn.svelte';
	import type { Drawing } from '#lib/drawings.ts';

	type Props = { title: string; lang: string | undefined; drawing: Drawing; minutes: number; href: string };
	let { title, lang, drawing, minutes, href }: Props = $props();
</script>

<li>
	<a {href} data-sveltekit-reset="false">
		<b {lang} dir="auto">{title}</b>
		<span class="under"><small>{minutes} min</small><Drawn name={drawing} /></span>
	</a>
</li>

<style>
	a {
		--drawn: clamp(3.6rem, 19vw, 5.6rem);

		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 1rem;
		height: 100%;
		min-height: 12.5rem;
		padding: 1.1rem 0.8rem 0.7rem 1rem;
		border-inline-start: 0.4rem solid var(--separator);
		border-radius: 0.35rem 1.6rem 1.6rem 0.35rem;
		background: var(--surface);
		text-decoration: none;
	}

	b {
		font: 700 1.2rem / 1.2 var(--display);
		letter-spacing: -0.01em;
		overflow-wrap: anywhere;
		hyphens: auto;
		hyphenate-limit-chars: 11 5 4;
	}

	.under {
		display: flex;
		align-items: end;
		justify-content: space-between;
		gap: 0.25rem;
	}

	small {
		padding-bottom: 0.4rem;
		font-size: 1rem;
		white-space: nowrap;
	}

	.under > :global(svg) {
		color: var(--line);
		transition: color 0.18s ease-out;
	}

	a:hover {
		background: var(--raised);
	}

	a:is(:hover, :focus-visible) .under > :global(svg) {
		color: var(--text);
	}

	@media (min-width: 64rem) {
		a {
			min-height: 13.5rem;
			padding: 1.3rem 1.1rem 1rem 1.25rem;
		}

		b {
			font-size: 1.35rem;
		}
	}
</style>
