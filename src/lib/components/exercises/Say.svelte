<script lang="ts">
	import type { KindProps } from './kinds.ts';
	import Sentence from './Sentence.svelte';

	let { asked, done, languages }: KindProps<'say'> = $props();
</script>

<div class="text">
	{#if asked.situation}
		<p class="muted" lang={languages.explained} dir="auto">{asked.situation}</p>
	{/if}
	<p class="sentence" lang={languages.native} dir="auto">{asked.meaning}</p>
	{#if asked.use}<p>With <b lang={languages.learning}>{asked.use}</b></p>{/if}
</div>
<Sentence tiles={asked.tiles} {done} {languages} />
