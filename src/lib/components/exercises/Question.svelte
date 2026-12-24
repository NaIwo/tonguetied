<script lang="ts">
	import { picked, type KindProps } from './kinds.ts';
	import Speak from '../Speak.svelte';
	import Options from './Options.svelte';

	let { asked, done, languages, hear }: KindProps<'question'> = $props();
</script>

{#if asked.isPhrase}
	<div class="phrase">
		<p class="sentence" lang={languages.learning} dir="auto">{asked.question}</p>
		<Speak text={asked.question} language={languages.learning} />
	</div>
{:else}
	<p class="sentence" lang={languages.explained} dir="auto">{asked.question}</p>
{/if}
<Options
	options={asked.options}
	label="Answers"
	lang={asked.isPhrase ? languages.native : languages.explained}
	done={picked(done)}
/>
{#if done}{@render hear?.(done.exercise.line, 'text')}{:else}{@render hear?.(asked.part)}{/if}

<style>
	.phrase {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}
</style>
