<script lang="ts">
	// Plays one line, in an exercise about it.
	import Icon from '#lib/components/Icon.svelte';
	import type { Line } from '#lib/listening.ts';
	import type { Tape } from '#lib/tape.svelte.ts';

	type Props = {
		tape: Tape;
		index: number;
		line: Line | undefined;
		look: 'button' | 'icon' | 'text' | 'meaning';
		canPlay: boolean;
		lang: string;
		native: string;
	};
	let { tape, index, line, look, canPlay, lang, native }: Props = $props();

	const isOn = $derived(tape.isHearing(index));
	const icon = $derived(isOn ? 'stop' : 'speak');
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
	<!-- Without a script it is one of the players at the end of the page. -->
	{#if look !== 'icon'}<noscript><p class="muted">Line {index + 1}</p></noscript>{/if}
	{#if canPlay}
		<button
			type="button"
			class={look === 'button' ? 'button main' : 'round'}
			aria-label={isOn ? 'Stop the line' : 'Play the line'}
			onclick={() => tape.hear(index)}
		>
			<Icon name={icon} />
			{#if look === 'button'}The line{/if}
		</button>
	{/if}
{/snippet}

<style>
	/* What the exercise is about, so it comes before everything else. */
	.main {
		justify-self: start;
		min-height: 3.5rem;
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
</style>
