<script lang="ts">
	import Marked from '../Marked.svelte';
	import type { KindProps } from './kinds.ts';

	let { asked, done, languages }: KindProps<'pair'> = $props();
</script>

{#each asked.sentences as sentence, index (index)}
	{const [before = '', after = ''] = $derived(sentence.split('___'))}
	{const part = $derived(done?.checked.parts[index])}
	<fieldset lang={languages.learning}>
		<legend dir="auto">
			{before}{#if part}<Marked
					segments={part.yours.length ? part.yours : [{ text: '', right: part.right }]}
				/>{:else}<span class="gap"><span class="visually-hidden" lang="en">gap</span></span
				>{/if}{after}
		</legend>
		{#if !done}
			<div class="words">
				{#each asked.words as word, place (place)}
					<label><input type="radio" name="answer{index}" value={word} data-key />{word}</label>
				{/each}
			</div>
		{/if}
	</fieldset>
{/each}

<style>
	fieldset + fieldset {
		padding-top: 1.25rem;
		border-top: 1px solid var(--separator);
	}

	legend {
		float: left;
		width: 100%;
		margin-bottom: 0.9rem;
		font-size: 1.25rem;
		font-weight: 550;
		line-height: 1.5;
	}

	/* The rest is gone once it is answered. */
	legend:last-child {
		margin-bottom: 0;
	}

	.gap {
		display: inline-block;
		width: 4rem;
		border-bottom: 3px solid var(--accent);
	}

	.words {
		clear: both;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 7rem), 1fr));
		gap: 0.5rem;
	}

	label {
		position: relative;
		display: grid;
		place-items: center;
		min-height: 3.25rem;
		padding: 0.4rem 0.8rem;
		border: 2px solid transparent;
		border-radius: var(--bubble);
		background: var(--raised);
		font-size: 1.1rem;
		font-weight: 600;
		text-align: center;
		overflow-wrap: anywhere;
		cursor: pointer;
	}

	label:has(:checked) {
		border-color: var(--text);
	}

	label:has(:focus-visible) {
		outline: 3px solid var(--text);
		outline-offset: 3px;
	}

	input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		opacity: 0;
		cursor: pointer;
	}
</style>
