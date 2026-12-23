<script lang="ts">
	// The controls of the player, at the bottom of the page, where a thumb reaches them. A page can have
	// its own on both sides of them; they are there without a script, too.
	import type { Snippet } from 'svelte';
	import Icon from '#lib/components/Icon.svelte';
	import type { Tape } from '#lib/tape.svelte.ts';
	import Speed from './Speed.svelte';

	type Props = {
		tape: Tape;
		/** What is played, for the screen of a locked phone. */
		title: string;
		/** Whoever speaks in every line. */
		speakers: string[];
		/** More lines are being written. */
		isGrowing?: boolean;
		/** The speed from the settings. */
		usual: number;
		/** What else is on the page: nothing, exercises about all of it, or one about a single line. */
		beside?: 'nothing' | 'whole' | 'line';
		/** There is something else to press first. */
		quiet?: boolean;
		/** As a row, where the rest of the page needs the room. */
		isThin?: boolean;
		/** Somebody can read it aloud. */
		canPlay?: boolean;
		/** Instead of the speed. */
		before?: Snippet;
		/** Instead of which line it is. Then all but the button to play waits until that is pressed. */
		after?: Snippet;
	};
	let {
		tape,
		title,
		speakers,
		isGrowing = false,
		usual,
		beside = 'nothing',
		quiet = false,
		isThin = false,
		canPlay = true,
		before,
		after
	}: Props = $props();

	const line = $derived(tape.current);
	const isAlone = $derived(new Set(speakers).size < 2);
	/** What only concerns the sound is not in the way of those who just read. */
	const isResting = $derived(after !== undefined && tape.state === 'idle');

	/** On the page itself, the keys do what they do in every player. */
	function onkeydown(event: KeyboardEvent) {
		const { key, target } = event;
		if (isResting || event.defaultPrevented) return;
		if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
		if (target instanceof Element && target.closest('input, textarea, button, a, summary, select, [role=button]'))
			return;
		const action = { ' ': 'toggle', ArrowLeft: 'back', ArrowRight: 'forward' } as const;
		if (!(key in action)) return;
		event.preventDefault();
		if (!event.repeat) tape[action[key as keyof typeof action]]();
	}

	/** Headphones, the keyboard's own keys and a locked phone. */
	const KEYS = {
		play: () => tape.isOn || tape.toggle(),
		pause: () => tape.pause(),
		previoustrack: () => tape.back(),
		nexttrack: () => tape.forward()
	};
	$effect(() => {
		if (isResting || tape.state === 'idle' || !('mediaSession' in navigator)) return;
		const session = navigator.mediaSession;
		session.metadata = new MediaMetadata({ title, artist: 'Tonguetied' });
		for (const [key, handle] of Object.entries(KEYS)) session.setActionHandler(key as keyof typeof KEYS, handle);
		return () => {
			session.metadata = null;
			session.playbackState = 'none';
			for (const key of Object.keys(KEYS)) session.setActionHandler(key as keyof typeof KEYS, null);
		};
	});
	$effect(() => {
		if ('mediaSession' in navigator && tape.state !== 'idle')
			navigator.mediaSession.playbackState = tape.isOn ? 'playing' : 'paused';
	});
</script>

<svelte:window {onkeydown} />

<!-- No `section`, as what a form in it leads to is elsewhere on the page. -->
<div role="region" class={{ dock: true, thin: isThin, shared: after, waits: !tape.isOn }} aria-label="Player">
	<div class="inside">
		{#if canPlay && !isResting}
			<div class="lines" aria-hidden="true">
				{#each speakers as _, index (index)}
					<i class={{ over: index < tape.at, now: index === tape.at }}></i>
				{/each}
			</div>
		{/if}
		<div class="controls">
			{#if before}<div class="side">{@render before()}</div>{:else}<Speed {tape} {usual} />{/if}
			{#if canPlay}
				<div class="transport">
					{#if beside !== 'line' && !isResting}
						<button type="button" class="round step" aria-label="Back one line" onclick={() => tape.back()}>
							<Icon name="previous" />
						</button>
					{/if}
					<button
						type="button"
						class={['play', { quiet, busy: tape.state === 'waiting' }]}
						aria-label={tape.isOn ? 'Pause' : 'Play'}
						onclick={() => tape.toggle()}
					>
						<Icon name={tape.isOn ? 'pause' : 'play'} />
					</button>
					{#if beside !== 'line' && !isResting}
						<button
							type="button"
							class="round step"
							aria-label="Next line"
							disabled={tape.at + 1 >= tape.length}
							onclick={() => tape.forward()}
						>
							<Icon name="following" />
						</button>
					{/if}
				</div>
			{/if}
			{#if after}
				<div class="side end">{@render after()}</div>
			{:else}
				<p class="where">
					{#if line >= 0 && !isAlone}<span>{speakers[line]}</span>{/if}
					<!-- The exercises are counted then, and one number is enough. -->
					<span class={{ 'visually-hidden': beside !== 'nothing' }}>
						<span class="visually-hidden">Line</span>
						{tape.at + 1} <span class="of">/ {tape.length}{isGrowing ? '…' : ''}</span>
					</span>
				</p>
			{/if}
		</div>
		{#if tape.state === 'failed'}
			<p class="error" role="alert">There is no sound right now. Try again.</p>
		{/if}
	</div>
</div>

<style>
	.dock {
		position: sticky;
		z-index: 2;
		bottom: 0;
		margin-top: auto;
		margin-inline: calc(-1 * var(--gutter));
		container-type: inline-size;
		padding: 0.6rem var(--gutter) calc(0.6rem + env(safe-area-inset-bottom));
		border-top: 1px solid var(--separator);
		background: var(--surface);
	}

	.inside {
		display: grid;
		gap: 0.6rem;
		width: min(100%, 30rem);
		margin-inline: auto;
	}

	.where {
		display: grid;
		justify-items: end;
		min-width: 0;
		font-size: 0.95rem;
		font-weight: 600;
		line-height: 1.3;
		font-variant-numeric: tabular-nums;
	}

	.where > span {
		overflow: hidden;
		max-width: 100%;
		text-overflow: ellipsis;
		white-space: nowrap;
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
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
		align-items: center;
		gap: clamp(0.25rem, 2.5vw, 1.25rem);
	}

	/* What the page has there is never cut, even if the middle is not quite in the middle then. */
	.shared .controls {
		grid-template-columns: minmax(min-content, 1fr) auto minmax(min-content, 1fr);
	}

	.transport {
		display: flex;
		align-items: center;
		gap: inherit;
	}

	.side {
		display: flex;
		align-items: center;
		min-width: 0;
	}

	.end {
		grid-column: 3;
		justify-content: end;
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

	.play {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.75rem;
		height: 3.75rem;
		padding: 0;
		border: 0;
		border-radius: 50% 50% 50% 0.6rem;
		background: var(--accent);
		color: var(--on-accent);
		font-size: 1.7rem;
		cursor: pointer;
	}

	.quiet {
		background: var(--text);
		color: var(--ground);
	}

	.play :global(path) {
		fill: currentColor;
	}

	.thin .inside {
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 1rem;
	}

	.thin .controls {
		display: flex;
		gap: 0.25rem;
	}

	.thin .lines {
		order: 1;
	}

	.thin .where {
		display: none;
	}

	.thin .play {
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50% 50% 50% 0.5rem;
		font-size: 1.3rem;
	}

	@container (max-width: 19rem) {
		.thin:has(.step) .lines {
			display: none;
		}
	}

	/* What the page has there needs the room, and is needed more. */
	@container (max-width: 30rem) {
		.shared.waits .step {
			display: none;
		}
	}

	/* With very large letters, what is not needed all the time makes room. */
	@container (max-width: 17rem) {
		.step {
			display: none;
		}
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

	@media (min-width: 64rem) {
		.dock {
			border: 0;
			border-radius: 2rem 2rem 0 0;
		}
	}

	/* It cannot do anything without a script; the lines are on the page then. */
	@media (scripting: none) {
		.dock:not(.shared),
		.transport {
			display: none;
		}
	}
</style>
