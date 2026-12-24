<script lang="ts">
	import { picked, type KindProps } from './kinds.ts';
	import Options from './Options.svelte';

	let { asked, done, languages, hear }: KindProps<'reply'> = $props();

	/** What fits depends on more than what was said last. */
	const BEFORE = 2;
</script>

<div class="text">
	<!-- When nobody has said anything yet, this is the question. -->
	<p class={asked.lines.length ? 'muted' : 'sentence'} lang={languages.explained} dir="auto">{asked.situation}</p>
	{#each asked.lines as { speaker, text }, index (index)}
		<p class="line" lang={languages.learning} dir="auto"><b>{speaker}</b> {text}</p>
	{/each}
	{#if done && asked.line !== undefined}{@render hear?.(asked.line, 'text')}{/if}
</div>
<Options
	options={asked.options}
	label="Your answer"
	lang={languages.learning}
	done={picked(done)}
/>
{#if !done && asked.line !== undefined}{@render hear?.([Math.max(0, asked.line - BEFORE), asked.line])}{/if}

<style>
	.line {
		font-size: 1.2rem;
		line-height: 1.45;
		overflow-wrap: anywhere;
	}

	b {
		display: block;
		color: var(--muted);
		font-size: 0.95rem;
		font-weight: 600;
	}
</style>
