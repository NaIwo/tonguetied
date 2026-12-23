<script lang="ts">
	// What the learner wrote, with the mistakes put right in it and the reasons under it.
	import { markMistakes, type Correction } from '#lib/corrections.ts';
	import Bubble from './Bubble.svelte';
	import Corrections from './Corrections.svelte';
	import Marked from './Marked.svelte';
	import SayIt from './SayIt.svelte';
	import Speak from './Speak.svelte';

	type Props = {
		text: string;
		corrections: Correction[];
		/** Words to say again, as they did not sound right. */
		mispronounced?: string[];
		/** The language being learned. */
		lang: string;
		rtl: boolean;
		/** The language of the explanations. */
		explainedIn: string;
	};
	let { text, corrections, mispronounced = [], lang, rtl, explainedIn }: Props = $props();

	const { segments, rest } = $derived(markMistakes(text, corrections));
</script>

<Bubble author="learner" {lang} dir={rtl ? 'rtl' : undefined}>
	<div class="said"><Marked {segments} /></div>
	{#if corrections.length}
		<Corrections {corrections} unplaced={rest} {lang} {explainedIn} />
	{/if}
	{#if mispronounced.length}
		<div class="sounds">
			<span class="muted">Pronunciation</span>
			<div>
				{#each mispronounced as word (word)}
					<span class="word">
						<strong {lang}>{word}</strong>
						<Speak text={word} language={lang} />
						<SayIt text={word} language={lang} />
					</span>
				{/each}
			</div>
		</div>
	{/if}
</Bubble>

<style>
	.said {
		white-space: pre-wrap;
	}

	.sounds,
	.sounds div {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		column-gap: 0.75rem;
	}

	.sounds {
		min-height: 2.75rem;
		margin-top: 0.65rem;
		padding-top: 0.3rem;
		border-top: 1px solid var(--line);
		font-size: 0.975rem;
	}

	.word {
		display: inline-flex;
		align-items: center;
		min-height: 2.75rem;
	}
</style>
