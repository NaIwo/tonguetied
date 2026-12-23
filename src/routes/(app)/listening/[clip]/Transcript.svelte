<script lang="ts">
	// What is said, to be read: a tap plays a line, and what it means is behind the dots, beside "Say it".
	import Icon from '#lib/components/Icon.svelte';
	import Phrases from '#lib/components/Phrases.svelte';
	import SayIt from '#lib/components/SayIt.svelte';
	import type { Line } from '#lib/listening.ts';
	import type { Tape } from '#lib/tape.svelte.ts';

	type Props = {
		lines: Line[];
		/** The words of each line. */
		words: { term: string; isSaved: boolean }[][];
		tape: Tape;
		canPlay: boolean;
		lang: string;
		native: string;
	};
	let { lines, words, tape, canPlay, lang, native }: Props = $props();

	const isAlone = $derived(new Set(lines.map(({ speaker }) => speaker)).size < 2);
</script>

<ol>
	{#each lines as { speaker, text, meaning }, index (index)}
		{const isNow = $derived(tape.current === index)}
		{const isFirst = $derived(speaker !== lines[index - 1]?.speaker)}
		<li class={{ now: isNow }} aria-current={isNow || undefined}>
			{#snippet said()}
				{#if !isAlone && isFirst}<b>{speaker}</b>{/if}
				<span {lang} dir="auto">{text}</span>
			{/snippet}
			{#if canPlay}
				<button type="button" class="line" onclick={() => tape.hear(index)}>{@render said()}</button>
			{:else}
				<div class="line">{@render said()}</div>
			{/if}
			<details>
				<summary class="round" aria-label="Meaning and words"><Icon name="more" /></summary>
				<div class="more">
					<div class="meaning">
						{#if meaning}<p class="muted" lang={native} dir="auto">{meaning}</p>{/if}
						<SayIt
							{text}
							language={lang}
							meaning={{ text: meaning, language: native }}
							model={canPlay ? tape.lineAt(index) : undefined}
						/>
					</div>
					<Phrases phrases={words[index] ?? []} {lang} from={{ line: String(index) }} />
				</div>
			</details>
		</li>
	{/each}
</ol>

<style>
	ol {
		border-radius: var(--bubble-large);
		background: var(--surface);
		overflow: hidden;
	}

	li + li {
		border-top: 1px solid var(--separator);
	}

	li {
		position: relative;
	}

	.line {
		display: block;
		width: 100%;
		min-height: 3.25rem;
		padding: 0.8rem 3.75rem 0.8rem clamp(1.1rem, 4vw, 1.5rem);
		border: 0;
		background: none;
		color: inherit;
		font: 500 1.1rem / 1.45 var(--body);
		text-align: start;
		overflow-wrap: anywhere;
	}

	button.line {
		cursor: pointer;
	}

	.line:focus-visible {
		outline-offset: -3px;
	}

	b {
		display: block;
		color: var(--muted);
		font-size: 0.95rem;
		font-weight: 600;
	}

	.now {
		background: var(--raised);
		box-shadow: inset 0.25rem 0 var(--accent);
	}

	summary {
		position: absolute;
		top: 0.3rem;
		right: 0.5rem;
		display: grid;
	}

	.more {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.75rem;
		padding: 0 clamp(1.1rem, 4vw, 1.5rem) 1.1rem;
	}

	.meaning {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
	}

	.more :global(.chip:not(:hover, .done)) {
		background: var(--ground);
	}

	.now .more :global(.done) {
		background: none;
	}
</style>
