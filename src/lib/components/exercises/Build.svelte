<script lang="ts">
	import type { KindProps } from './kinds.ts';
	import Tiles from './Tiles.svelte';
	import Written from './Written.svelte';

	let { asked, done, languages }: KindProps<'build'> = $props();
</script>

<p class="sentence" lang={languages.native} dir="auto">{asked.meaning}</p>
{#if done}
	<Written {done} lang={languages.learning} />
{:else}
	<Tiles
		tiles={asked.tiles}
		label={asked.isWord ? 'Letters' : 'Words'}
		result={asked.isWord ? 'Your word' : 'Your sentence'}
		joint={asked.isWord ? '' : ' '}
		lang={languages.learning}
	/>
{/if}
