<script lang="ts">
	import { picked, type KindProps } from './kinds.ts';
	import Options from './Options.svelte';
	import Typed from './Typed.svelte';
	import Written from './Written.svelte';

	let { asked, done, languages }: KindProps<'guess'> = $props();

	const [first, ...others] = $derived(asked.clues);
	let isHelped = $state(false);
</script>

{#if isHelped}<input type="hidden" name="helped" value="1" />{/if}
<div class="text" lang={languages.learning}>
	<p class="sentence" dir="auto">{first}</p>
	{#each others as clue, index (index)}
		{#if done}
			<p class="clue" dir="auto">{clue}</p>
		{:else}
			<details ontoggle={() => (isHelped = true)}>
				<summary class="link" lang="en">Another clue</summary>
				<p class="clue" dir="auto">{clue}</p>
			</details>
		{/if}
	{/each}
</div>
{#if asked.options.length}
	<Options
		options={asked.options}
		label="The word"
		lang={languages.learning}
		done={picked(done)}
	/>
{:else if done}
	<Written {done} lang={languages.learning} />
{:else}
	<Typed label="The word" lang={languages.learning} />
{/if}

<style>
	.clue {
		font-size: 1.15rem;
		overflow-wrap: anywhere;
	}

	details[open] > summary {
		display: none;
	}

	/* One after the other. */
	details:not([open]) ~ details {
		display: none;
	}
</style>
