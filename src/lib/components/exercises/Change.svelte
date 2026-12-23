<script lang="ts">
	import type { KindProps } from './kinds.ts';
	import Sentence from './Sentence.svelte';

	let { asked, done, languages }: KindProps<'change'> = $props();
</script>

<div class="text">
	<p class="sentence" lang={languages.learning} dir="auto">{asked.source}</p>
	<p class="task" lang={languages.explained} dir="auto">{asked.instruction}</p>
</div>
<Sentence tiles={asked.tiles} {done} {languages} />

<style>
	.task {
		padding-inline-start: 0.9rem;
		border-inline-start: 3px solid var(--accent);
	}
</style>
