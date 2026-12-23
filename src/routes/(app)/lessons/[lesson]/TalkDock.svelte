<script lang="ts">
	// What a thumb needs while they talk: the microphone, the last answer once more or slower, and the
	// way back to writing.
	import { onMount, tick, type Snippet } from 'svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Microphone from '#lib/components/Microphone.svelte';
	import Speed from '#lib/components/Speed.svelte';
	import { RECORDING_MAX } from '#lib/pronunciation.ts';
	import type { Take } from '#lib/recorder.ts';
	import { talk, type Unsent } from '#lib/talk.svelte.ts';
	import type { Tape } from '#lib/tape.svelte.ts';
	import { player } from '#lib/voice.svelte.ts';

	type Props = {
		lesson: string;
		/** What the teacher has said last. */
		answer: Tape | null;
		/** The speed from the settings. */
		usual: number;
		/** Resolves to what went wrong, if that is over and done with. */
		onsend: (one: Unsent) => Promise<string>;
		onlistening: (isListening: boolean) => void;
		onwrite: () => void;
		/** What went wrong with the answer. */
		failure?: Snippet | undefined;
		/** To try that again is what to press now. */
		quiet?: boolean;
	};
	let { lesson, answer, usual, onsend, onlistening, onwrite, failure, quiet = false }: Props = $props();

	/** In seconds. Less than this says nothing. */
	const SHORTEST = 0.5;

	const unsent = $derived(talk.unsentIn(lesson));
	/** Why nothing was heard, until they try again. */
	let problem = $state('');
	let isListening = $state(false);
	let seconds = $state(0);
	let isPausing = $state(false);
	let microphone = $state<Microphone>();
	/** Where they began to speak. The page may be for another lesson by the time it is over. */
	let saidIn = '';

	$effect(() => {
		if (!isListening) return;
		seconds = 0;
		const timer = setInterval(() => seconds++, 1000);
		return () => clearInterval(timer);
	});

	function show(isOn: boolean) {
		isListening = isOn;
		onlistening(isOn);
		if (!isOn) return;
		saidIn = lesson;
		// It must not begin to talk while they do.
		answer?.stop();
		problem = '';
	}
	async function send(one: Unsent) {
		problem = '';
		problem = await onsend(one);
	}
	$effect(() => {
		// Another answer has begun, so what was wrong before is over.
		void answer;
		problem = '';
	});
	async function drop(one: Unsent) {
		talk.forget(one);
		await tick();
		focus();
	}
	const focusOn = (button: HTMLButtonElement) => button.focus({ preventScroll: true });
	async function again(one: Unsent) {
		const outcome = send(one);
		await tick();
		focus();
		await outcome;
	}
	/** They have left, or listened to something in the middle of it. */
	function keep(said: Take) {
		if (said.seconds >= SHORTEST) talk.keep(said, saidIn, 'You were interrupted.');
	}

	/** Opens the microphone once it is their turn, unless they are busy with something else. */
	export function listen() {
		const { activeElement } = document;
		const isWriting = activeElement?.matches('input:not([type=checkbox]), textarea');
		if (player.isLeftAlone) return;
		if (talk.isHandsFree && !unsent && !isWriting && getSelection()?.isCollapsed !== false) microphone?.open(true);
	}

	export const focus = () => microphone?.focus();

	onMount(() => {
		talk.recall();
		focus();
		if (talk.first === 'learner') microphone?.open(false);
	});
</script>

<svelte:window
	onbeforeunload={(event) => {
		if (isListening) event.preventDefault();
	}}
/>

<div class="dock">
	{@render failure?.()}
	{#if unsent?.problem}
		<div class="unsent">
			<p class="error" role="alert">{unsent.problem}</p>
			<button type="button" class="link" onclick={() => drop(unsent)}>Delete</button>
		</div>
	{:else if problem}
		<p class="error" role="alert">{problem}</p>
	{:else if answer?.state === 'failed'}
		<p class="error" role="alert">There is no sound right now.</p>
	{/if}
	<div class="controls">
		<div class="side">
			{#if answer?.length}
				<button
					type="button"
					class="round"
					aria-label={answer.isOn ? 'Stop' : 'Again'}
					onclick={() => (answer.isOn ? answer.stop() : answer.toggle())}
				>
					<Icon name={answer.isOn ? 'stop' : 'speak'} />
				</button>
				<Speed tape={answer} {usual} />
			{/if}
		</div>
		<div class="middle">
			{#if unsent?.problem}
				<button type="button" class="again" aria-label="Send again" onclick={() => again(unsent)} {@attach focusOn}>
					<Icon name="send" />
				</button>
			{/if}
			<Microphone
				bind:this={microphone}
				large
				{quiet}
				converses
				endsItself={talk.isHandsFree}
				ontake={(said) => send(talk.keep(said, saidIn))}
				oninterrupted={keep}
				busy={unsent !== null}
				onproblem={(sentence) => (problem = sentence)}
				onrecording={show}
				onpause={(share) => (isPausing = share > 0)}
			/>
			<p class="what" aria-hidden="true">
				{#if isPausing}
					Sending…
				{:else if isListening}
					Done <span>0:{String(Math.min(seconds, RECORDING_MAX)).padStart(2, '0')}</span>
				{:else if unsent?.problem}
					Send again
				{:else if !unsent}
					Speak
				{/if}
			</p>
		</div>
		<div class="side end">
			<button type="button" class="round" aria-label="Write" onclick={onwrite}><Icon name="keyboard" /></button>
		</div>
	</div>
	<label class="check">
		<input type="checkbox" bind:checked={() => talk.isHandsFree, (isOn) => (talk.isHandsFree = isOn)} />
		Hands-free
	</label>
	<span class="visually-hidden" role="status">{unsent?.isSending ? 'Writing it down' : ''}</span>
</div>

<style>
	.dock {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.4rem;
		width: min(100%, 30rem);
		margin-inline: auto;
	}

	.controls {
		display: grid;
		grid-template-columns: minmax(min-content, 1fr) auto minmax(min-content, 1fr);
		align-items: center;
	}

	.side {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		/* Next to the microphone, and not to what is written under it. */
		margin-bottom: 1.6rem;
	}

	.end {
		justify-content: end;
	}

	.side :global(.round) {
		width: 3rem;
		height: 3rem;
		color: var(--text);
	}

	.middle {
		display: grid;
		justify-items: center;
	}

	/* Where the microphone is, which has to wait. */
	.again {
		display: grid;
		place-items: center;
		width: 5rem;
		height: 5rem;
		margin: 0.75rem;
		border: 0;
		border-radius: 2.5rem 2.5rem 0.5rem;
		background: var(--accent);
		color: var(--on-accent);
		font-size: 1.9rem;
		cursor: pointer;
	}

	.again ~ :global(.microphone) {
		display: none;
	}

	.unsent {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0 1rem;
	}

	.what {
		min-height: 1.6rem;
		font-weight: 650;
		line-height: 1.6rem;
		font-variant-numeric: tabular-nums;
	}

	.what span {
		color: var(--muted);
		font-weight: 400;
	}

	.check {
		justify-self: center;
	}
</style>
