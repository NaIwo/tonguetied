<script lang="ts">
	// While they talk, there is nothing they have to press. This is for when they want something else:
	// to hear it slower, to pause, to write or to end it.
	import { onMount, type Snippet } from 'svelte';
	import Form from '#lib/components/Form.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Undelivered from '#lib/components/Undelivered.svelte';
	import type { Conversation } from '#lib/conversation.svelte.ts';
	import { SPEEDS } from '#lib/speech.ts';
	import { talk, type Unsent } from '#lib/talk.svelte.ts';
	import type { Tape } from '#lib/tape.svelte.ts';
	import { player } from '#lib/voice.svelte.ts';

	type Props = {
		conversation: Conversation | null;
		/** What the teacher has said last. */
		answer: Tape | null;
		/** The speed from the settings. */
		usual: number;
		unsent: Unsent | null;
		/** Sends again what did not arrive. */
		onsend: (one: Unsent) => void;
		onwrite: () => void;
		/** They write something here, such as what they have said. */
		onwriting: () => void;
		/** Whether there is a lesson to go over. */
		canFinish: boolean;
		/** It is paused because they write that, and goes on once it is sent. */
		isWriting: boolean;
		/** The teacher has to be asked again first. */
		isStuck: boolean;
		/** What went wrong with the answer. */
		failure: Snippet;
	};
	let { conversation, answer, usual, unsent, onsend, onwrite, onwriting, isWriting, canFinish, isStuck, failure }: Props =
		$props();

	const isPaused = $derived(conversation?.state === 'paused');
	const isSlowest = $derived(player.speed === SPEEDS[0]);
	const problem = $derived(conversation?.problem || (answer?.state === 'failed' ? 'There is no sound right now.' : ''));

	/** What they have not understood is said once more. */
	function slow() {
		if (!answer) return;
		answer.slow(usual);
		if (!answer.isOn) answer.from(0);
	}

	function open() {
		talk.begin(talk.first);
		void conversation?.open();
	}

	let box: HTMLElement;
	let pausing = $state<HTMLButtonElement>();
	/** Where to go on: in a pause that is the first thing to press, whatever the reason is. */
	export const focus = () =>
		(isPaused ? box.querySelector<HTMLElement>(':scope > :not(.controls) button, :scope > button') : pausing)?.focus({ preventScroll: true });
	onMount(focus);
	$effect(() => {
		void [isPaused, isStuck, unsent?.problem, answer?.hasBegun];
		// What they have pressed is gone, or cannot be pressed any more.
		const { activeElement } = document;
		if (activeElement === document.body || activeElement === pausing) focus();
	});
</script>

<!-- It never listens where nobody sees it. -->
<svelte:document
	onvisibilitychange={() => {
		if (document.hidden) conversation?.pause();
	}}
	onfocusin={({ target }) => {
		if (target instanceof Element && target.matches('textarea, input:not([type=hidden])')) onwriting();
	}}
/>
<svelte:window
	onbeforeunload={(event) => {
		if (conversation?.isHearing) event.preventDefault();
	}}
/>

<div class="dock" bind:this={box}>
	{#if isPaused}{@render failure()}{/if}
	{#if unsent?.problem}
		<Undelivered {unsent} {onsend} />
	{:else if problem}
		<p class="error" role="alert">{problem}</p>
	{/if}
	{#if isPaused && !unsent && !isStuck}
		<button type="button" class={['button', 'wide', { quiet: isWriting }]} onclick={open}>
			<Icon name="microphone" />{conversation?.problem ? 'Try again' : conversation?.isNew ? 'Start talking' : 'Go on'}
		</button>
	{:else if conversation?.isNoisy}
		<div class="noisy">
			<p>It is loud here.</p>
			<button type="button" class="chip" onclick={() => (talk.isByTap = true)}>Tap to speak</button>
		</div>
	{/if}
	<div class="controls">
		<button type="button" onclick={slow} disabled={!answer?.length}>
			<Icon name="speak" />{isSlowest ? 'Faster' : 'Slower'}
		</button>
		<button
			type="button"
			bind:this={pausing}
			disabled={isPaused}
			onclick={() => conversation?.pause()}
		>
			<Icon name="pause" />Pause
		</button>
		<button type="button" onclick={onwrite}><Icon name="keyboard" />Write</button>
		{#if canFinish}
			<Form action="?/finish">
				{#snippet children(pending)}
					<button aria-disabled={pending} onclick={() => conversation?.close(true)}><Icon name="stop" />End</button>
				{/snippet}
			</Form>
		{:else}
			<a href="/lessons" onclick={() => conversation?.close(true)}><Icon name="stop" />End</a>
		{/if}
	</div>
</div>

<style>
	.dock {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.75rem;
		width: min(100%, 30rem);
		margin-inline: auto;
	}

	.dock > .button {
		justify-self: center;
		width: min(100%, 20rem);
	}

	/* It is over in a moment. */
	.dock:has(:global(form[aria-busy='true'])) > .button {
		visibility: hidden;
	}

	.noisy {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.5rem 1rem;
		color: var(--muted);
	}

	.controls {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
	}

	.controls :global(form) {
		display: contents;
	}

	.controls :is(button, a) {
		display: grid;
		justify-items: center;
		gap: 0.3rem;
		min-height: 4rem;
		padding: 0.6rem 0.25rem 0.5rem;
		border: 0;
		border-radius: 1.1rem 1.1rem 1.1rem 0.3rem;
		background: none;
		color: var(--text);
		font: 600 0.95rem / 1.2 var(--body);
		text-decoration: none;
		cursor: pointer;
	}

	.controls :global(svg) {
		font-size: 1.5rem;
	}

	.controls :is(button, a):not(:disabled):hover {
		background: var(--raised);
	}

	.controls :disabled {
		color: var(--muted);
		cursor: default;
	}
</style>
