<script lang="ts">
	// Plays one line, in an exercise about it.
	import Icon from '#lib/components/Icon.svelte';
	import type { Line } from '#lib/listening.ts';
	import type { Tape } from './tape.svelte.ts';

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
	{#if canPlay}
		<button
			type="button"
			class={look === 'button' ? 'button quiet' : 'round'}
			aria-label={isOn ? 'Stop the line' : 'Play the line'}
			onclick={() => tape.hear(index)}
		>
			<Icon name={icon} />
			{#if look === 'button'}The line{/if}
		</button>
	{/if}
{/snippet}

<style>
	.button {
		justify-self: start;
		font-size: 1.1rem;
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
