<script lang="ts">
	import { picked, type KindProps } from './kinds.ts';
	import Options from './Options.svelte';

	let { asked, done, languages, hear }: KindProps<'question'> = $props();
</script>

<p class="sentence" lang={languages.explained} dir="auto">{asked.question}</p>
<Options
	options={asked.options}
	label="Answers"
	lang={languages.explained}
	done={picked(done)}
/>
{#if done}{@render hear?.(done.exercise.line, 'text')}{:else}{@render hear?.(asked.part)}{/if}
