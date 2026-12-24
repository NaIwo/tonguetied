<script lang="ts">
	// What is said, to be read: a tap plays a line, and what it means is behind the dots, beside "Say it".
	import Following from '#lib/components/Following.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Phrases from '#lib/components/Phrases.svelte';
	import SayIt from '#lib/components/SayIt.svelte';
	import { bringIntoView, noticeScrolling } from '#lib/in-view.ts';
	import type { Line } from '#lib/listening.ts';
	import { sidesOf } from '#lib/speakers.ts';
	import type { Tape } from '#lib/tape.svelte.ts';

	type Props = {
		lines: Line[];
		/** The words of each line. */
		words: { term: string; isSaved: boolean }[][];
		tape: Tape;
		canPlay: boolean;
		/** The lines that an answer went wrong about, with where to look at it again. */
		missed: Map<number, string>;
		/** The address that saves a word. */
		save: string;
		lang: string;
		native: string;
	};
	let { lines, words, tape, canPlay, missed, save, lang, native }: Props = $props();

	const speakers = $derived(lines.map(({ speaker }) => speaker));
	const isAlone = $derived(new Set(speakers).size < 2);
	const sides = $derived(sidesOf(speakers));

	let list = $state<HTMLElement>();
	$effect(noticeScrolling);
	$effect(() => {
		const line = tape.isOn && list?.children[tape.at];
		if (line) bringIntoView([line]);
	});
	/** Where what is said stands, line by line. */
	const texts = $state<HTMLElement[]>([]);
</script>

<!-- As in a text that is read aloud: the rest steps back for the line one hears. -->
<ol class={{ alone: isAlone, told: tape.isOn }} bind:this={list}>
	{#each lines as { speaker, text, meaning }, index (index)}
		{const isNow = $derived(tape.current === index)}
		{const isFirst = $derived(speaker !== lines[index - 1]?.speaker)}
		<li
			class={{ turn: !isAlone, other: sides[index], first: isFirst }}
			aria-current={isNow || undefined}
		>
			{#snippet said()}<span {lang} dir="auto" bind:this={texts[index]}>{text}</span>{/snippet}
			{#if !isAlone && isFirst}<b class="who">{speaker}</b>{/if}
			<div class={{ said: true, now: isNow }}>
				{#if isNow}<Following {text} language={lang} inside={texts[index]} />{/if}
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
						<Phrases phrases={words[index] ?? []} {lang} from={{ line: String(index) }} action={save} />
					</div>
				</details>
			</div>
			{#if missed.has(index)}<a class="missed" href={missed.get(index)}>You missed this one</a>{/if}
		</li>
	{/each}
</ol>

<style>
	ol {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.4rem;
	}

	.first:not(:first-child) {
		margin-top: 0.8rem;
	}

	li .said {
		position: relative;
		min-width: 8rem;
		padding: 0;
		overflow: hidden;
	}

	.alone {
		gap: 0;
		border-radius: var(--bubble-large);
		background: var(--surface);
		overflow: hidden;
	}

	.alone li + li {
		border-top: 1px solid var(--separator);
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

	li .now {
		--saying: #ffc4b4;
		--saying-blend: multiply;
		background: var(--text);
		color: var(--ground);
	}

	.now :global(:is(summary, .round, .muted)) {
		color: inherit;
	}

	.now :global(:is(.round:hover, .chip)) {
		background: rgb(10 9 9 / 0.1);
		color: inherit;
	}

	.missed {
		display: flex;
		align-items: center;
		min-height: 2.75rem;
		padding-inline: 0.3rem;
		color: var(--error);
		font-weight: 600;
		text-decoration: none;
	}

	.missed:hover {
		text-decoration: underline;
	}

	.alone .missed {
		padding-inline: clamp(1.1rem, 4vw, 1.5rem);
	}

	.told .said:not(.now) .line {
		color: var(--muted);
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

	li .said:not(.now) .more :global(.chip:not(:hover, .done)) {
		background: var(--ground);
	}

	.now .more :global(.done) {
		background: none;
	}
</style>
