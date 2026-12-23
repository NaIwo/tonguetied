<script lang="ts">
	// The field for a message, which is posted as `text`. Those who can talk have a microphone in it
	// while it is empty, and then their conversation goes on aloud until they want to write again.
	import { onDestroy } from 'svelte';
	import { goto, invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import type { Take } from '#lib/recorder.ts';
	import { talk } from '#lib/talk.svelte.ts';
	import type { Tape } from '#lib/tape.svelte.ts';
	import { MESSAGE_MAX } from '#lib/validation.ts';
	import Form from './Form.svelte';
	import Icon from './Icon.svelte';
	import Microphone from './Microphone.svelte';

	type Props = {
		action: string;
		/** The lesson it is in, or null if a message begins a new one. */
		lesson?: string | null;
		/** The other side is writing, so sending has to wait. */
		busy: boolean;
		/** The language messages are written in. */
		language: { code: string; rtl: boolean };
		/** What came back from a failed attempt to send. */
		failed?: { text: string; error: string } | null;
		/** Something else is what to press first, until there is something to send. */
		quiet?: boolean;
		/** Whether writing is what the page is for. */
		focused?: boolean;
		/** What the other side has said last. */
		answer?: Tape | null;
	};
	let { action, lesson = null, busy, language, failed, quiet = false, focused = true, answer }: Props = $props();

	let text = $derived(failed?.text ?? '');
	let isRecording = $state(false);
	let seconds = $state(0);
	let field = $state<HTMLTextAreaElement>();

	const canTalk = $derived(Boolean(page.data.voice?.canTalk));
	const kept = $derived(talk.kept?.lesson === lesson ? talk.kept : null);
	const isTalking = $derived(canTalk && talk.isOn);
	const isEmpty = $derived(!text.trim());

	$effect(() => {
		if (!isRecording) return;
		seconds = 0;
		const timer = setInterval(() => seconds++, 1000);
		return () => clearInterval(timer);
	});

	function setUp(field: HTMLTextAreaElement) {
		// On a phone this would open the keyboard over the conversation.
		if (focused && matchMedia('(pointer: fine)').matches) field.focus({ preventScroll: true });
	}

	function skipEmpty(event: MouseEvent) {
		if (!isEmpty) return;
		event.preventDefault();
		field?.focus();
	}

	function sendOnEnter(event: KeyboardEvent & { currentTarget: HTMLTextAreaElement }) {
		// Enter also confirms a word in Japanese and similar keyboards.
		if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
		event.preventDefault();
		if (!busy && !isEmpty) event.currentTarget.form?.requestSubmit();
	}

	/** On the way to a lesson that has begun here. */
	let isLeaving = false;
	async function arrive(sent: Promise<string | null>) {
		const id = await sent;
		if (!id) return;
		if (id === lesson) return invalidateAll();
		isLeaving = true;
		await goto(`/lessons/${id}`);
	}

	function record(isOn: boolean) {
		isRecording = isOn;
		if (isOn) talk.isOn = true;
	}
	function take(said: Take) {
		answer?.stop();
		void arrive(talk.send(said, lesson));
	}

	function writeAgain() {
		answer?.stop();
		talk.isOn = false;
		talk.problem = '';
	}
	onDestroy(() => {
		if (!isLeaving) talk.isOn = false;
	});
</script>

<svelte:window
	onbeforeunload={(event) => {
		if (kept) event.preventDefault();
	}}
/>

<Form {action} reset>
	{#snippet children(pending)}
		{#if failed?.error}<p class="error" role="alert">{failed.error}</p>{/if}
		{#if canTalk && talk.problem}
			<div class="unsent">
				<p class="error" role="alert">{talk.problem}</p>
				{#if kept}
					<div>
						<button type="button" class="chip" onclick={() => arrive(talk.sendAgain())}>Send again</button>
						<button type="button" class="link" onclick={() => talk.forget()}>Delete</button>
					</div>
				{/if}
			</div>
		{/if}
		<div class={['composer', { talking: isTalking, quiet: quiet && isEmpty && !isTalking }]}>
			{#if isTalking}
				<button type="button" class="round" aria-label="Write" disabled={isRecording} onclick={writeAgain}>
					<Icon name="keyboard" />
				</button>
				<div class="middle">
					{#if isRecording}
						<span class="time">0:{String(seconds).padStart(2, '0')}</span>
					{:else if answer?.length || answer?.isOn}
						<button type="button" class="chip" onclick={() => (answer.isOn ? answer.stop() : answer.toggle())}>
							<Icon name={answer.isOn ? 'stop' : 'speak'} />
							{answer.isOn ? 'Stop' : 'Again'}
						</button>
					{/if}
				</div>
			{:else}
				<textarea
					name="text"
					rows="1"
					aria-label="Your message"
					maxlength={MESSAGE_MAX}
					lang={language.code}
					dir={language.rtl ? 'auto' : undefined}
					bind:value={text}
					bind:this={field}
					autocomplete="off"
					enterkeyhint="send"
					spellcheck="false"
					onkeydown={sendOnEnter}
					{@attach setUp}
				></textarea>
			{/if}
			<div class="end">
				{#if canTalk && (isTalking || isEmpty)}
					<Microphone
						ontake={take}
						busy={busy || pending || talk.isSending}
						onproblem={(problem) => (talk.problem = problem)}
						onrecording={record}
					/>
				{:else}
					<button class="send" aria-label="Send" aria-disabled={pending || busy} onclick={skipEmpty}>
						<Icon name="send" />
					</button>
				{/if}
			</div>
		</div>
		<span class="visually-hidden" role="status">{talk.isSending ? 'Writing it down' : ''}</span>
	{/snippet}
</Form>

<style>
	.composer {
		position: relative;
	}

	.talking {
		display: flex;
		align-items: center;
		min-height: 3.5rem;
		padding: 0 4rem 0 0.375rem;
		border: 1px solid var(--line);
		border-radius: 1.75rem;
		background: var(--surface);
	}

	.middle {
		display: grid;
		flex: 1;
		place-items: center;
	}

	.time {
		font-variant-numeric: tabular-nums;
	}

	.unsent,
	.unsent div {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1rem;
	}

	.unsent .error {
		flex: 1 1 10rem;
	}

	textarea {
		min-height: 3.5rem;
		max-height: 35svh;
		padding: 0.85rem 4rem 0.85rem 1.25rem;
		border-radius: 1.75rem;
		background: var(--surface);
		field-sizing: content;
		resize: none;
	}

	textarea:focus-visible {
		border-color: var(--text);
		outline-width: 1px;
		outline-offset: 0;
	}

	.end {
		position: absolute;
		right: 0.375rem;
		bottom: 0.375rem;
	}

	.send,
	.end :global(.round:not(.recording)) {
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: var(--accent);
		color: var(--on-accent);
		font-size: 1.2rem;
		cursor: pointer;
	}

	.quiet .send,
	.quiet .end :global(.round:not(.recording)) {
		background: var(--raised);
		color: var(--text);
	}

	.end :global(button[aria-disabled='true']) {
		cursor: progress;
		opacity: 0.45;
	}
</style>
