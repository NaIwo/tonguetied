<script lang="ts">
	// What the learner wrote, with the mistakes put right in it and the reasons under it.
	import { markMistakes, type Correction } from '#lib/corrections.ts';
	import Bubble from './Bubble.svelte';
	import Corrections from './Corrections.svelte';
	import Marked from './Marked.svelte';

	type Props = {
		text: string;
		corrections: Correction[];
		/** The language being learned. */
		lang: string;
		rtl: boolean;
		/** The language of the explanations. */
		explainedIn: string;
	};
	let { text, corrections, lang, rtl, explainedIn }: Props = $props();

	const { segments, rest } = $derived(markMistakes(text, corrections));
</script>

<Bubble author="learner" {lang} dir={rtl ? 'rtl' : undefined}>
	<div class="said"><Marked {segments} /></div>
	{#if corrections.length}
		<Corrections {corrections} unplaced={rest} {lang} {explainedIn} />
	{/if}
</Bubble>

<style>
	.said {
		white-space: pre-wrap;
	}
</style>
