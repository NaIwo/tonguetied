<script lang="ts">
	// Plays what an exercise is about and nothing else: a line, or a part of the recording.
	import Icon from '#lib/components/Icon.svelte';
	import type { Part } from '#lib/exercises/types.ts';
	import type { Line } from '#lib/listening.ts';
	import type { Tape } from '#lib/tape.svelte.ts';

	type Props = {
		tape: Tape;
		/** A line, some of them, or null for all. */
		lines: number | Part | null;
		/** What is said there, when they may know. */
		line: Line | undefined;
		look: 'button' | 'icon' | 'text' | 'meaning';
		canPlay: boolean;
		lang: string;
		native: string;
		/** The sounds of all lines, for those without a script. */
		sounds: string[];
	};
	let { tape, lines, line, look, canPlay, lang, native, sounds }: Props = $props();

	const isLine = $derived(typeof lines === 'number');
	const [from, to] = $derived(
		typeof lines === 'number' ? [lines, lines] : (lines ?? [0, sounds.length - 1])
	);
	const isOn = $derived(tape.isHearing(from, to));
</script>

{#if look === 'text' || look === 'meaning'}
	<div class="line">
		{@render button()}
		<div>
			{#if look === 'text' && line?.text}<p class="said" {lang} dir="auto">{line.text}</p>{/if}
			{#if line?.meaning}<p class="muted" lang={native} dir="auto">{line.meaning}</p>{/if}
		</div>
	</div>
{:else}
	{@render button()}
{/if}

{#snippet button()}
	<noscript>
		{#each sounds.slice(from, to + 1) as sound (sound)}<audio controls preload="none" src={sound}></audio>{/each}
	</noscript>
	{#if canPlay && look === 'button'}
		<button
			type="button"
			class={['button', isLine ? 'main' : 'quiet']}
			onclick={() => tape.hear(from, to)}
		>
			<Icon name={isOn ? 'stop' : 'speak'} />
			{isOn ? 'Stop' : isLine ? 'Hear the line' : 'Hear that part again'}
		</button>
	{:else if canPlay}
		<button
			type="button"
			class="round"
			aria-label={isOn ? 'Stop the line' : 'Play the line'}
			onclick={() => tape.hear(from, to)}
		>
			<Icon name={isOn ? 'stop' : 'speak'} />
		</button>
	{/if}
{/snippet}

<style>
	.button {
		justify-self: start;
		min-height: 3.25rem;
	}

	/* What the exercise is about, so it comes before everything else. */
	.main {
		padding-inline: 1.6rem;
		background: var(--text);
		color: var(--ground);
		font-size: 1.15rem;
	}

	.round {
		background: var(--raised);
		color: var(--text);
	}

	.line {
		display: flex;
		align-items: center;
		gap: 0.9rem;
	}

	.line div {
		min-width: 0;
		overflow-wrap: anywhere;
	}

	.said {
		font-weight: 550;
	}

	audio {
		width: 100%;
	}
</style>
