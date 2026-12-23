<script lang="ts">
	// A whole sentence as the answer: put together from its words, or typed.
	import Tiles from './Tiles.svelte';
	import Typed from './Typed.svelte';
	import Written from './Written.svelte';
	import type { Checked } from '#lib/exercises/check.ts';
	import type { Languages } from './kinds.ts';

	type Props = { tiles: string[]; done: { checked: Checked } | null; languages: Languages };
	let { tiles, done, languages }: Props = $props();
</script>

{#if done}
	<Written {done} lang={languages.learning} />
{:else if tiles.length}
	<Tiles {tiles} label="Words" lang={languages.learning} />
{:else}
	<Typed label="Your sentence" lang={languages.learning} />
{/if}
