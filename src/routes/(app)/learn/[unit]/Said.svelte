<script lang="ts">
	// Things to say: how one says each of them, what it means and when. Each can be heard.
	import type { Snippet } from 'svelte';
	import type { Languages } from '#lib/components/exercises/kinds.ts';
	import Speak from '#lib/components/Speak.svelte';
	import type { Example, Phrase } from '#lib/learn.ts';

	type Props = {
		phrases: (Example & Partial<Pick<Phrase, 'when'>>)[];
		languages: Languages;
		/** Something else to say about each, below it. */
		more?: Snippet<[index: number]>;
		/** Many of them, to look over. */
		small?: boolean;
	};
	let { phrases, languages, more, small = false }: Props = $props();
</script>

<ul class={{ small }}>
	{#each phrases as { text, means, when }, index (text)}
		<li>
			<div>
				<b lang={languages.learning} dir="auto">{text}</b>
				<span lang={languages.native} dir="auto">{means}</span>
				{#if when && !small}<small lang={languages.explained} dir="auto">{when}</small>{/if}
				{@render more?.(index)}
			</div>
			<Speak {text} language={languages.learning} />
		</li>
	{/each}
</ul>

<style>
	ul {
		border-radius: var(--bubble-large);
		background: var(--surface);
	}

	li {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 1.15rem clamp(1.1rem, 4vw, 1.75rem);
		overflow-wrap: anywhere;
	}

	li + li {
		border-top: 1px solid var(--separator);
	}

	div {
		display: grid;
		min-width: 0;
	}

	b {
		font: 700 1.6rem / 1.25 var(--display);
		text-wrap: balance;
	}

	span {
		font-size: 1.1rem;
	}

	small {
		margin-top: 0.4rem;
		color: var(--muted);
		font-size: 0.95rem;
		line-height: 1.45;
		text-wrap: pretty;
	}

	.small li {
		align-items: center;
		padding-block: 0.7rem;
	}

	.small b {
		font: 600 1.1rem / 1.35 var(--body);
	}

	.small span {
		color: var(--muted);
		font-size: 0.95rem;
	}

	li > :global(button) {
		flex: none;
		margin-inline-end: -0.5rem;
	}
</style>
