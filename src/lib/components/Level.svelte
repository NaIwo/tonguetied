<script lang="ts">
	// How well a word is known: up to four dots, with the name for screen readers and on hover.
	import { LEVEL_NAMES, LEVELS_OF_WORDS, type WordLevel } from '#lib/words.ts';

	/** `decorative` is for places that have the name next to it. */
	let { level, decorative = false }: { level: WordLevel; decorative?: boolean } = $props();
	const filled = $derived(LEVELS_OF_WORDS.indexOf(level));
</script>

<span class="level" title={decorative ? undefined : LEVEL_NAMES[level]}>
	{#each [1, 2, 3, 4] as dot (dot)}<i class={{ on: dot <= filled, all: level === 'known' }}></i>{/each}
	{#if !decorative}<span class="visually-hidden">{LEVEL_NAMES[level]}</span>{/if}
</span>

<style>
	.level {
		position: relative;
		display: inline-flex;
		gap: 0.2rem;
	}

	i {
		width: 0.5rem;
		height: 0.5rem;
		border: 1.5px solid var(--line);
		border-radius: 50% 50% 50% 0;
	}

	.on {
		border-color: var(--accent);
		background: var(--accent);
	}

	.all {
		border-color: var(--success);
		background: var(--success);
	}
</style>
