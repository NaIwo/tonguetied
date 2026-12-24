<script lang="ts" module>
	/** Only one listens at a time. */
	let stopOther = () => {};
</script>

<script lang="ts">
	// Tap to record, tap to stop. Nothing is kept or sent from here: `ontake` gets what was said.
	import { tick } from 'svelte';
	import { explainRecorder, startRecording, type Recording, type Take } from '#lib/recorder.ts';
	import { player } from '#lib/voice.svelte.ts';
	import Icon from './Icon.svelte';

	type Props = {
		ontake: (take: Take) => void;
		/** What it does for screen readers, such as "Say it". */
		label?: string;
		/** Something is being done with the last one, so a new one has to wait. */
		busy?: boolean;
		/** When it is what the page is for. */
		large?: boolean;
		/** Something else is what to press now. */
		quiet?: boolean;
		/** Whether Enter presses it, see Exercise.svelte. */
		main?: boolean;
		/** Shows why there is no recording, and '' once there is, where there is no room for it here. */
		onproblem?: (problem: string) => void;
		/** While it listens, so that everything else can make room. */
		onrecording?: (isRecording: boolean) => void;
		/** Gets what was said until something else ended it. It is dropped if left out. */
		oninterrupted?: (take: Take) => void;
	};
	let {
		ontake,
		label = 'Speak',
		busy = false,
		large = false,
		quiet = false,
		main = false,
		onproblem,
		onrecording,
		oninterrupted
	}: Props = $props();

	let phase = $state<'idle' | 'asking' | 'recording' | 'ending'>('idle');
	let level = $state(0);
	let problem = $state('');
	let recording: Recording | null = null;
	/** Changes with every start and end, as the browser may take a while to ask. */
	let turn = 0;

	function show(sentence: string) {
		problem = sentence;
		onproblem?.(sentence);
	}
	function change(next: typeof phase) {
		if ((phase === 'recording') !== (next === 'recording')) onrecording?.(next === 'recording');
		phase = next;
	}

	function cancel() {
		turn++;
		recording?.cancel();
		recording = null;
		change('idle');
	}

	/** Not because they wanted it. */
	function interrupt() {
		const ended = oninterrupted && recording;
		if (!ended) return cancel();
		turn++;
		recording = null;
		change('idle');
		ended.stop().then(oninterrupted, fail);
	}

	let button = $state<HTMLButtonElement>();
	export async function focus() {
		// It is only there once the page is alive.
		if (!button) await tick();
		button?.focus({ preventScroll: true });
	}

	/** Opens it for somebody who has tapped something else. */
	export function open() {
		if (phase === 'idle' && !busy && !document.hidden) void start();
	}

	async function start() {
		stopOther();
		stopOther = interrupt;
		// Or it would be recorded, too.
		if (player.state !== 'idle') player.pause();
		player.unlock();
		show('');
		level = 0;
		change('asking');
		const own = ++turn;
		try {
			const started = await startRecording({ onlevel: (now) => (level = now), onfull: stop });
			if (own !== turn) return started.cancel();
			recording = started;
			change('recording');
		} catch (error) {
			if (own === turn) fail(error);
		}
	}

	async function stop() {
		if (!recording) return;
		const own = ++turn;
		const ended = recording;
		recording = null;
		change('ending');
		try {
			const take = await ended.stop();
			if (own !== turn) return oninterrupted?.(take);
			change('idle');
			ontake(take);
		} catch (error) {
			if (own === turn) fail(error);
		}
	}

	function fail(error: unknown) {
		change('idle');
		show(explainRecorder(error));
	}

	function press() {
		if (phase === 'recording') void stop();
		else if (phase === 'asking') cancel();
		else if (phase === 'idle' && !busy) void start();
	}

	// Whoever wants to hear something now does not want to be heard.
	$effect(() => {
		if (phase === 'recording' && (player.state === 'waiting' || player.state === 'playing')) interrupt();
	});
	/** There is nothing to press without JavaScript. */
	let isAlive = $state(false);
	$effect(() => {
		isAlive = true;
		return interrupt;
	});
</script>

<!-- It never listens where nobody sees it. -->
<svelte:document
	onvisibilitychange={() => {
		if (document.hidden && (phase === 'recording' || phase === 'asking')) interrupt();
	}}
/>

{#if isAlive}
	<div class={['microphone', { large, quiet }]}>
		<button
			type="button"
			bind:this={button}
			class={['round', phase]}
			aria-label={phase === 'recording' ? 'Done' : phase === 'asking' ? 'Cancel' : label}
			aria-busy={busy || phase === 'ending'}
			aria-disabled={busy || phase === 'ending'}
			data-main={main || undefined}
			style:--level={level.toFixed(2)}
			onclick={press}
			onkeydown={(event) => {
				if (event.key !== 'Escape' || phase === 'idle') return;
				event.stopPropagation();
				event.preventDefault();
				cancel();
			}}
		>
			<Icon name={phase === 'recording' ? 'stop' : 'microphone'} />
		</button>
		<span class="visually-hidden" role="status">{phase === 'recording' ? 'Recording' : ''}</span>
		{#if problem && !onproblem}<p class="error" role="alert">{problem}</p>{/if}
	</div>
{/if}

<style>
	.microphone {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
		min-width: 0;
		isolation: isolate;
	}

	.round {
		position: relative;
	}

	.large {
		flex-direction: column;
		text-align: center;
	}

	.large .round {
		width: 5rem;
		height: 5rem;
		margin: 0.75rem;
		border-radius: 2.5rem 2.5rem 2.5rem 0.5rem;
		background: var(--accent);
		color: var(--on-accent);
		font-size: 1.9rem;
	}

	.quiet .round {
		background: var(--raised);
		color: var(--text);
	}

	.round.recording {
		border-radius: 50%;
		background: var(--text);
		color: var(--ground);
	}

	/* Grows with the voice, so that one can see that something is heard. */
	.recording::before {
		position: absolute;
		z-index: -1;
		inset: 0;
		border-radius: 50%;
		background: var(--accent);
		opacity: 0.75;
		scale: calc(1 + 0.45 * var(--level));
		transition: scale 0.08s linear;
		content: '';
	}

	@keyframes turn {
		to {
			rotate: 1turn;
		}
	}

	/* Most answers are quick, and nothing should flash then. */
	[aria-busy='true']::after {
		position: absolute;
		inset: 0.2rem;
		border: 2px solid currentColor;
		border-top-color: transparent;
		border-radius: 50%;
		animation: turn 0.9s 0.2s linear infinite backwards;
		content: '';
	}
</style>
