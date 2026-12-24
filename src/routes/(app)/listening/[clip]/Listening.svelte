<script lang="ts">
	// The first step while it plays: who is talking, and how to stop it. There is nothing to answer and
	// nothing to read.
	import Icon from '#lib/components/Icon.svelte';
	import PlayerKeys from '#lib/components/PlayerKeys.svelte';
	import { SPEEDS } from '#lib/speech.ts';
	import type { Tape } from '#lib/tape.svelte.ts';
	import { player } from '#lib/voice.svelte.ts';

	type Props = {
		tape: Tape;
		title: string;
		/** Whoever speaks in every line. */
		speakers: string[];
		/** No line is missing any more. */
		isComplete: boolean;
		/** The speed from the settings. */
		usual: number;
		/** What comes after it, once it is over. */
		then: string;
		isOver: boolean;
		/** Where that is, and what it is called while they still listen. */
		next: { href: string; name: string };
	};
	let { tape, title, speakers, isComplete, usual, then, isOver, next }: Props = $props();

	const names = $derived([...new Set(speakers)]);
	const share = $derived(isOver ? 1 : tape.at / Math.max(1, tape.length));
	const isSlowest = $derived(player.speed === SPEEDS[0]);
</script>

<PlayerKeys {tape} {title} />

<div class="middle">
	<div>
		<h2 tabindex="-1" role="status">{isOver ? then : 'Just listen'}</h2>
		<p class="muted">You do not have to catch every word.</p>
	</div>
	<ul aria-hidden="true">
		{#each names as name (name)}
			{const talks = $derived(tape.current >= 0 && speakers[tape.current] === name)}
			<li class={{ talks }}>{#if talks}<Icon name="wave" />{/if}{name}</li>
		{/each}
	</ul>
</div>

<div class="controls">
	<div class="bar" aria-hidden="true">{#if isComplete}<i style:width="{Math.round(100 * share)}%"></i>{/if}</div>
	<button type="button" class="link" onclick={() => tape.from(0)}>From the start</button>
	<button
		type="button"
		class={['play', { busy: tape.state === 'waiting' }]}
		aria-label={tape.isOn ? 'Pause' : 'Play'}
		onclick={() => tape.toggle()}
	>
		<Icon name={tape.isOn ? 'pause' : 'play'} />
	</button>
	<button type="button" class="link" onclick={() => tape.slow(usual)}>{isSlowest ? 'Faster' : 'Slower'}</button>
	{#if tape.state === 'failed'}
		<p class="error" role="alert">There is no sound right now. Try again.</p>
	{/if}
	<a class="link muted" href={next.href}>{next.name}</a>
</div>

<style>
	.middle {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.75rem;
		margin-block: auto;
	}

	h2 {
		margin-bottom: 0.4rem;
		font-size: 1.75rem;
		line-height: 1.15;
	}

	ul {
		display: grid;
		gap: 0.9rem;
	}

	li {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		width: 78%;
		min-height: clamp(3.5rem, 11svh, 5.2rem);
		padding: 0.75rem 1.4rem;
		border-radius: 2rem 2rem 2rem 0.4rem;
		background: var(--surface);
		color: var(--muted);
		font: 700 1.25rem / 1.2 var(--display);
		overflow-wrap: anywhere;
		transition: background 0.2s;
	}

	li:nth-child(even) {
		justify-self: end;
		border-radius: 2rem 2rem 0.4rem;
	}

	.talks {
		background: var(--text);
		color: var(--ground);
	}

	.controls {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
		align-items: center;
		justify-items: start;
		gap: 1rem 0.5rem;
		padding-bottom: calc(1rem + env(safe-area-inset-bottom));
	}

	.bar,
	.error,
	a {
		grid-column: 1 / -1;
	}

	.bar {
		width: 100%;
		height: 0.35rem;
		border-radius: 1rem;
		background: var(--ahead);
		overflow: hidden;
	}

	i {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: var(--text);
		transition: width 0.4s;
	}

	.play {
		position: relative;
		display: grid;
		place-items: center;
		width: 5.4rem;
		height: 5.4rem;
		padding: 0;
		border: 0;
		border-radius: 50% 50% 50% 0.8rem;
		background: var(--accent);
		color: var(--on-accent);
		font-size: 2.4rem;
		cursor: pointer;
	}

	.play :global(path) {
		fill: currentColor;
	}

	.play + .link {
		justify-self: end;
	}

	button.link {
		color: var(--text);
		font-weight: 600;
		text-align: start;
	}

	a {
		justify-self: center;
	}

	@keyframes turn {
		to {
			rotate: 1turn;
		}
	}

	/* Most lines are there at once, and nothing should flash then. */
	@keyframes appear {
		from {
			opacity: 0;
		}
	}

	.busy::after {
		position: absolute;
		inset: 0.45rem;
		border: 3px solid currentColor;
		border-top-color: transparent;
		border-radius: 50%;
		animation:
			turn 0.9s linear infinite,
			appear 0.2s 0.3s backwards;
		content: '';
	}
</style>
