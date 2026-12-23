<script lang="ts">
	import Marked from '../Marked.svelte';
	import type { KindProps } from './kinds.ts';
	import Options from './Options.svelte';
	import Typed from './Typed.svelte';

	let { asked, done, languages }: KindProps<'fix'> = $props();

	const [found, correction] = $derived(done?.checked.parts ?? []);
	const given = $derived((done?.answer ?? '').split('\n'));
</script>

<div class="exercise">
	{#if asked.meaning}<p class="muted" lang={languages.native} dir="auto">{asked.meaning}</p>{/if}
	{#if done && found && correction}
		<p class="sentence" lang={languages.learning} dir="auto">
			<Marked
				segments={asked.words.flatMap((word, index) => [
					index === done.exercise.wrong ? { text: word, right: correction.right } : { text: word },
					{ text: ' ' }
				])}
			/>
		</p>
		{#if done.checked.result !== 'right' && given[0]}
			<p class="muted">
				You: <span lang={languages.learning}
					>{asked.words[Number(given[0])]} → {given[1] || '…'}</span
				>
			</p>
		{/if}
	{:else}
		<fieldset lang={languages.learning}>
			<legend class="visually-hidden" lang="en">The wrong word</legend>
			{#each asked.words as word, index (index)}
				<label><input type="radio" name="answer0" value={index} data-key />{word}</label>
			{/each}
		</fieldset>
		<!-- Not before a word is picked, as it would say which one it is. -->
		<div class="correction">
			{#if asked.options.length}
				<Options
					name="answer1"
					options={asked.options}
					label="What it should be"
					lang={languages.learning}
				/>
			{:else}
				<Typed name="answer1" label="What it should be" lang={languages.learning} />
			{/if}
		</div>
	{/if}
</div>

<style>
	.exercise {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.25rem;
	}

	fieldset {
		display: flex;
		flex-wrap: wrap;
		gap: 0.45rem;
	}

	label {
		position: relative;
		display: grid;
		place-items: center;
		min-width: 2.75rem;
		min-height: 2.9rem;
		padding: 0.35rem 0.85rem;
		border-radius: 0.95rem 0.95rem 0.95rem 0.25rem;
		background: var(--raised);
		font-size: 1.15rem;
		font-weight: 550;
		overflow-wrap: anywhere;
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

	input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		opacity: 0;
		cursor: pointer;
	}

	.correction {
		visibility: hidden;
	}

	fieldset:has(:checked) + .correction {
		visibility: visible;
	}
</style>
