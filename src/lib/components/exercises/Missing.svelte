<script lang="ts">
	// A line with gaps. The words are tapped into them, one after the other, or typed right there.
	import Marked from '../Marked.svelte';
	import type { KindProps } from './kinds.ts';
	import { focusOnComputer } from './fields.ts';
	import Letters from './Letters.svelte';

	let { asked, done, languages, hear }: KindProps<'missing'> = $props();

	const lang = $derived(languages.learning);
	/** The place of the option in every gap, or null. */
	let filled = $state<(number | null)[]>([]);
	const free = $derived(asked.gaps.findIndex((_, gap) => (filled[gap] ?? null) === null));
	let chosen = $state<number | null>(null);
	const current = $derived(chosen ?? free);

	let isReady = $state(false);
	$effect(() => {
		isReady = true;
	});

	function put(option: number) {
		if (current < 0) return;
		filled[current] = option;
		chosen = null;
	}
	/** Empties a gap, or picks an empty one to go on with. */
	function open(gap: number) {
		filled[gap] = null;
		chosen = gap;
	}
	const textOf = (gap: number) => asked.options[filled[gap] ?? -1] ?? '';
</script>

{#if !done}{@render hear?.(asked.line)}{/if}
<p class="sentence" {lang} dir="auto">
	{#each asked.words as word, index (index)}
		{const gap = $derived(asked.gaps.indexOf(index))}
		{const part = $derived(done?.checked.parts[gap])}
		{const [before, after] = $derived(gap < 0 ? [word, ''] : word.split('_'))}
		{before}{#if gap < 0}{:else if part}<Marked
				segments={part.yours.length ? part.yours : [{ text: '', right: part.right }]}
			/>{:else if !asked.options.length}<input
				type="text"
				name="answer{gap}"
				size="8"
				maxlength="60"
				aria-label="Word {gap + 1}"
				autocomplete="off"
				autocapitalize="off"
				autocorrect="off"
				spellcheck="false"
				enterkeyhint={gap < asked.gaps.length - 1 ? 'next' : 'go'}
				{@attach gap === 0 && focusOnComputer}
			/>{:else}{#if isReady}<input type="hidden" name="answer{gap}" value={textOf(gap)} /><button
					type="button"
					class={['gap', { current: gap === current }]}
					aria-label="Word {gap + 1}: {textOf(gap) || 'empty'}"
					aria-pressed={gap === current}
					data-part="answer{gap}"
					onclick={() => open(gap)}>{textOf(gap) || '\u00a0'}</button
				>{/if}<noscript><input type="text" name="answer{gap}" size="8" aria-label="Word {gap + 1}" /></noscript>{/if}{after}{' '}
	{/each}
</p>
{#if done}
	{@render hear?.(asked.line, 'meaning')}
{:else if asked.options.length}
	<div class="bank" role="group" aria-label="Words" {lang}>
		{#each asked.options as option, index (index)}
			<button
				type="button"
				class="word"
				disabled={filled.includes(index)}
				data-key
				onclick={() => put(index)}>{option}</button
			>
		{/each}
	</div>
{:else}
	<Letters {lang} />
{/if}

<style>
	.sentence {
		line-height: 2;
	}

	.sentence input[type='text'] {
		display: inline-block;
		width: auto;
		max-width: 100%;
		min-height: 2.75rem;
		padding: 0.1rem 0.7rem;
		font-size: 1.2rem;
	}

	.gap {
		min-width: 5rem;
		min-height: 2.75rem;
		padding: 0.1rem 0.7rem;
		border: 2px solid var(--line);
		border-radius: 0.8rem 0.8rem 0.8rem 0.2rem;
		background: none;
		color: inherit;
		font: inherit;
		line-height: 1.4;
		cursor: pointer;
	}

	.gap.current {
		border-color: var(--accent);
	}

	.bank {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	.word {
		min-width: 2.75rem;
		min-height: 2.9rem;
		padding: 0.4rem 0.95rem;
		border: 0;
		border-radius: 0.95rem 0.95rem 0.95rem 0.25rem;
		background: var(--raised);
		color: var(--text);
		font: 600 1.1rem / 1.3 var(--body);
		overflow-wrap: anywhere;
		cursor: pointer;
	}

	.word:disabled {
		opacity: 0.18;
		cursor: default;
	}

	@media (hover: hover) {
		.word:enabled:hover {
			background: var(--separator);
		}
	}
</style>
