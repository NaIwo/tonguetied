<script lang="ts">
	// The field for a message, which is posted as `text`. Those who can talk have a button for that in it
	// while it is empty.
	import type { Snippet } from 'svelte';
	import { talk } from '#lib/talk.svelte.ts';
	import { MESSAGE_MAX } from '#lib/validation.ts';
	import Form from './Form.svelte';
	import Icon from './Icon.svelte';

	type Props = {
		action: string;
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
		/** Goes on talking instead. Only given where one can. */
		ontalk?: (() => void) | undefined;
		/** Something to settle first. */
		notice?: Snippet | undefined;
	};
	let { action, busy, language, failed, quiet = false, focused = true, ontalk, notice }: Props = $props();

	let text = $derived(failed?.text ?? '');
	let field = $state<HTMLTextAreaElement>();
	const isEmpty = $derived(!text.trim());
	/** Nobody can talk without JavaScript, so there they have to be able to send. */
	let isAlive = $state(false);
	$effect(() => void (isAlive = true));
	const canTalk = $derived(isAlive && ontalk && isEmpty);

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
</script>

<Form {action} reset>
	{#snippet children(pending)}
		{#if failed?.error}<p class="error" role="alert">{failed.error}</p>{/if}
		{@render notice?.()}
		<div class={['composer', { quiet: quiet && isEmpty, talks: canTalk }]}>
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
				oninput={() => (talk.isOn = false)}
				{@attach setUp}
			></textarea>
			{#if canTalk}
				<button type="button" class="send talk" onclick={ontalk}><Icon name="microphone" />Speak</button>
			{:else}
				<button class="send" aria-label="Send" aria-disabled={pending || busy} onclick={skipEmpty}>
					<Icon name="send" />
				</button>
			{/if}
		</div>
	{/snippet}
</Form>

<style>
	.composer {
		position: relative;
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

	.talks textarea {
		padding-right: 7.25rem;
	}

	textarea:focus-visible {
		border-color: var(--text);
		outline-width: 1px;
		outline-offset: 0;
	}

	.send {
		position: absolute;
		right: 0.375rem;
		bottom: 0.375rem;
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

	.talk {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		width: auto;
		padding: 0 1.1rem 0 0.9rem;
		border-radius: 1.5rem 1.5rem 0.3rem;
		font: 650 1.0625rem var(--body);
	}

	.quiet .send {
		background: var(--raised);
		color: var(--text);
	}

	.send[aria-disabled='true'] {
		cursor: progress;
		opacity: 0.45;
	}
</style>
