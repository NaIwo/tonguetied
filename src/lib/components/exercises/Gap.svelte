<script lang="ts">
	import Marked from '../Marked.svelte';
	import { picked, type KindProps } from './kinds.ts';
	import Options from './Options.svelte';
	import Typed from './Typed.svelte';

	let { asked, done, languages }: KindProps<'gap'> = $props();
	let written = $state('');
	const part = $derived(done?.checked.parts[0]);
</script>

<div class="text">
	<p class="sentence" lang={languages.learning} dir="auto">
		{asked.before}{#if part}<Marked
				segments={part.yours.length ? part.yours : [{ text: '', right: part.right }]}
			/>{:else}<span class={["gap", { filled: written }]}
				><span class="visually-hidden" lang="en">gap</span>{written}</span
			>{/if}{asked.after}
	</p>
	{#if asked.cue}<p class="cue" lang={languages.learning}>{asked.cue}</p>{/if}
	{#if asked.meaning}<p class="muted" lang={languages.native} dir="auto">{asked.meaning}</p>{/if}
</div>
{#if asked.options.length}
	<Options
		options={asked.options}
		label="What fits"
		lang={languages.learning}
		done={picked(done)}
		onpick={(option) => (written = option)}
	/>
{:else if !done}
	<Typed label="What fits" lang={languages.learning} bind:value={written} />
{/if}

<style>
	.gap {
		display: inline-block;
		min-width: 4rem;
		padding-inline: 0.3rem;
		border-bottom: 3px solid var(--accent);
		text-align: center;
		vertical-align: baseline;
	}

	.gap:not(.filled)::before {
		content: '\200b';
	}

	.cue {
		justify-self: start;
		padding: 0.15rem 0.8rem;
		border-radius: 1rem;
		background: var(--raised);
		font-weight: 600;
	}
</style>
