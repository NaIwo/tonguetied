<script lang="ts">
	// The controls of the player, at the bottom of the page, where a thumb reaches them.
	import Icon from '#lib/components/Icon.svelte';
	import { speedName } from '#lib/speech.ts';
	import { player } from '#lib/voice.svelte.ts';
	import type { Tape } from './tape.svelte.ts';

	type Props = {
		tape: Tape;
		/** Whoever speaks in every line. */
		speakers: string[];
		/** More lines are being written. */
		isGrowing: boolean;
		/** The speed from the settings. */
		usual: number;
	};
	let { tape, speakers, isGrowing, usual }: Props = $props();

	const line = $derived(tape.current);
	const isAlone = $derived(new Set(speakers).size < 2);

	/** On the page itself, the keys do what they do in every player. */
	function onkeydown(event: KeyboardEvent) {
		const { key, target } = event;
		if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
		if (target instanceof Element && target.closest('input, textarea, button, a, summary, select')) return;
		const action = { ' ': 'toggle', ArrowLeft: 'back', ArrowRight: 'forward' } as const;
		if (!(key in action)) return;
		event.preventDefault();
		if (!event.repeat) tape[action[key as keyof typeof action]]();
	}
</script>

<svelte:window {onkeydown} />

<section class="dock" aria-label="Player">
	<div class="inside">
		<p class="where">
			<span>{line >= 0 && !isAlone ? speakers[line] : ''}</span>
			<span>
				<span class="visually-hidden">Line</span>
				{tape.at + 1} <span class="of">/ {tape.length}{isGrowing ? '…' : ''}</span>
			</span>
		</p>
		<div class="lines" aria-hidden="true">
			{#each speakers as _, index (index)}
				<i class={{ over: index < tape.at, now: index === tape.at }}></i>
			{/each}
		</div>
		<div class="controls">
			<button
				type="button"
				class="round speed"
				aria-label="Speed: {player.speed} percent"
				onclick={() => tape.slow(usual)}>{speedName(player.speed)}</button
			>
			<button type="button" class="round" aria-label="Back one line" onclick={() => tape.back()}>
				<Icon name="previous" />
			</button>
			<button
				type="button"
				class={['play', { busy: tape.state === 'waiting' }]}
				aria-label={tape.isOn ? 'Pause' : 'Play'}
				onclick={() => tape.toggle()}
			>
				<Icon name={tape.isOn ? 'pause' : 'play'} />
			</button>
			<button
				type="button"
				class="round"
				aria-label="Next line"
				disabled={tape.at + 1 >= tape.length}
				onclick={() => tape.forward()}
			>
				<Icon name="following" />
			</button>
		</div>
		{#if tape.state === 'failed'}
			<p class="error" role="alert">There is no sound right now. Try again.</p>
		{/if}
	</div>
</section>

<style>
	.dock {
		position: sticky;
		z-index: 2;
		bottom: 0;
		margin-inline: calc(-1 * var(--gutter));
		padding: 0.6rem var(--gutter) calc(0.6rem + env(safe-area-inset-bottom));
		border-top: 1px solid var(--separator);
		background: var(--surface);
	}

	.inside {
		display: grid;
		gap: 0.35rem;
		width: min(100%, 26rem);
		margin-inline: auto;
	}

	.where {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		min-height: 1.4rem;
		font-size: 0.95rem;
		font-weight: 600;
		line-height: 1.4rem;
		font-variant-numeric: tabular-nums;
	}

	.of {
		color: var(--muted);
		font-weight: 400;
	}

	/* One piece for every line. */
	.lines {
		display: flex;
		gap: 3px;
	}

	i {
		flex: 1;
		height: 0.35rem;
		border-radius: 1rem;
		background: var(--separator);
	}

	.over {
		background: var(--muted);
	}

	.now {
		background: var(--accent);
	}

	.controls {
		display: grid;
		grid-template-columns: 1fr auto auto auto 1fr;
		align-items: center;
		gap: clamp(0.5rem, 4vw, 1.25rem);
	}

	.round {
		width: 3rem;
		height: 3rem;
		color: var(--text);
	}

	.round:disabled {
		opacity: 0.3;
		cursor: default;
	}

	.speed {
		width: auto;
		min-width: 3rem;
		justify-self: start;
		margin-inline-start: -0.5rem;
		font: 650 1rem var(--body);
		font-variant-numeric: tabular-nums;
	}

	.play {
		position: relative;
		display: grid;
		place-items: center;
		width: 4rem;
		height: 4rem;
		padding: 0;
		border: 0;
		border-radius: 50% 50% 50% 0.6rem;
		background: var(--accent);
		color: var(--on-accent);
		font-size: 1.7rem;
		cursor: pointer;
	}

	.play :global(path) {
		fill: currentColor;
	}

	@keyframes turn {
		to {
			rotate: 1turn;
		}
	}

	@keyframes appear {
		from {
			opacity: 0;
		}
	}

	/* Most lines are there at once, and nothing should flash then. */
	.busy::after {
		position: absolute;
		inset: 0.35rem;
		border: 3px solid currentColor;
		border-top-color: transparent;
		border-radius: 50%;
		animation:
			turn 0.9s linear infinite,
			appear 0.2s 0.3s backwards;
		content: '';
	}

	/* It cannot do anything without a script; the lines are on the page then. */
	@media (scripting: none) {
		.dock {
			display: none;
		}
	}
</style>
