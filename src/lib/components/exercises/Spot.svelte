<script lang="ts">
	import Marked from '../Marked.svelte';
	import type { KindProps } from './kinds.ts';

	let { asked, done, languages, hear }: KindProps<'spot'> = $props();

	const tapped = $derived(new Set(done?.answer.split('\n').filter(Boolean).map(Number)));
</script>

{#if done}
	{const { changed, said } = $derived(done.exercise)}
	<ul lang={languages.learning}>
		{#each asked.words as word, index (index)}
			{const at = $derived(changed.indexOf(index))}
			{const isTapped = $derived(tapped.has(index))}
			<li class={{ found: at >= 0 && isTapped, missed: at >= 0 && !isTapped, extra: at < 0 && isTapped }}>
				{#if at >= 0}<Marked segments={[{ text: word, right: said[at] ?? '' }]} />{:else}{word}{/if}
				{#if at >= 0 && !isTapped}
					<span class="visually-hidden" lang="en">missed</span>
				{:else if at < 0 && isTapped}
					<span class="visually-hidden" lang="en">was said like this</span>
				{/if}
			</li>
		{/each}
	</ul>
	{@render hear?.(asked.line, 'meaning')}
{:else}
	{@render hear?.(asked.line)}
	<fieldset lang={languages.learning}>
		<legend lang="en">Tap what you hear differently</legend>
		{#each asked.words as word, index (index)}
			<label><input type="checkbox" name="answer" value={index} data-key />{word}</label>
		{/each}
	</fieldset>
{/if}

<style>
	fieldset,
	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.45rem;
	}

	legend {
		margin-bottom: 0.75rem;
	}

	label,
	li {
		position: relative;
		display: grid;
		grid-auto-flow: column;
		place-items: center;
		gap: 0.4rem;
		min-width: 2.75rem;
		min-height: 2.9rem;
		padding: 0.35rem 0.85rem;
		border: 2px solid transparent;
		border-radius: 0.95rem 0.95rem 0.95rem 0.25rem;
		background: var(--raised);
		font-size: 1.15rem;
		font-weight: 550;
		overflow-wrap: anywhere;
	}

	label {
		cursor: pointer;
	}

	label:has(:checked) {
		background: var(--text);
		color: var(--ground);
	}

	label:has(:focus-visible) {
		outline: 3px solid var(--text);
		outline-offset: 3px;
	}

	input[type='checkbox'] {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		opacity: 0;
		cursor: pointer;
	}

	.found {
		border-color: var(--success);
	}

	.missed {
		border-color: var(--accent);
	}

	/* It was said like this. */
	.extra {
		border: 2px dashed var(--line);
	}
</style>
