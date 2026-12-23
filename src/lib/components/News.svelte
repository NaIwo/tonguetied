<script lang="ts">
	// What is being made for them, what is ready and what went wrong: in a place, or everywhere. It
	// stays until they have opened it.
	import { news } from '#lib/news.svelte.ts';
	import type { Way } from '#lib/server/ways.ts';
	import Strip from './Strip.svelte';

	let { way }: { way?: Way } = $props();
	const some = $derived(news.of(way));
</script>

{#if some.length}
	<ul aria-label="New">
		{#each some as one (one.id)}<li><Strip {one} /></li>{/each}
	</ul>
{/if}

<style>
	ul {
		display: grid;
		gap: 0.6rem;
	}
</style>
