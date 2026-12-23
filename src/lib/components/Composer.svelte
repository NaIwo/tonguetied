<script lang="ts">
	// The field for a message, which is posted as `text`.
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
		/** Whether writing is what the page is for. */
		focused?: boolean;
	};
	let { action, busy, language, failed, focused = true }: Props = $props();

	function setUp(field: HTMLTextAreaElement) {
		// On a phone this would open the keyboard over the conversation.
		if (focused && matchMedia('(pointer: fine)').matches) field.focus({ preventScroll: true });
	}

	function skipEmpty(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
		const field = event.currentTarget.form?.elements.namedItem('text');
		if (!(field instanceof HTMLTextAreaElement) || field.value.trim()) return;
		event.preventDefault();
		field.focus();
	}

	function sendOnEnter(event: KeyboardEvent & { currentTarget: HTMLTextAreaElement }) {
		// Enter also confirms a word in Japanese and similar keyboards.
		if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
		event.preventDefault();
		if (!busy && event.currentTarget.value.trim()) event.currentTarget.form?.requestSubmit();
	}
</script>

<Form {action} reset>
	{#snippet children(pending)}
		{#if failed?.error}<p class="error" role="alert">{failed.error}</p>{/if}
		<div class="composer">
			<textarea
				name="text"
				rows="1"
				aria-label="Your message"
				maxlength={MESSAGE_MAX}
				lang={language.code}
				dir={language.rtl ? 'auto' : undefined}
				value={failed?.text}
				autocomplete="off"
				enterkeyhint="send"
				spellcheck="false"
				onkeydown={sendOnEnter}
				{@attach setUp}
			></textarea>
			<button aria-label="Send" aria-disabled={pending || busy} onclick={skipEmpty}>
				<Icon name="send" />
			</button>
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

	textarea:focus-visible {
		border-color: var(--text);
		outline-width: 1px;
		outline-offset: 0;
	}

	button {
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

	button[aria-disabled='true'] {
		cursor: progress;
		opacity: 0.45;
	}
</style>
