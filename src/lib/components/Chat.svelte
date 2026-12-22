<script lang="ts">
	// A conversation: a bar that stays at the top, the messages, and a field that stays at the bottom.
	import type { Snippet } from 'svelte';
	import { MESSAGE_MAX } from '#lib/validation.ts';
	import Form from './Form.svelte';

	type Props = {
		title: string;
		/** Buttons and links in the bar. */
		actions?: Snippet;
		/** Where a new message is posted, as `text`. */
		action: string;
		/** The other side is writing, so sending has to wait. */
		busy: boolean;
		/** The language messages are written in. */
		language: { code: string; rtl: boolean };
		/** What came back from a failed attempt to send. */
		failed?: { text: string; error: string } | null;
		children: Snippet;
	};
	let { title, actions, action, busy, language, failed, children }: Props = $props();

	function setUp(field: HTMLTextAreaElement) {
		// On a phone this would open the keyboard over the conversation.
		if (matchMedia('(pointer: fine)').matches) field.focus({ preventScroll: true });
	}

	function sendOnEnter(event: KeyboardEvent & { currentTarget: HTMLTextAreaElement }) {
		// Enter also confirms a word in Japanese and similar keyboards.
		if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
		event.preventDefault();
		if (!busy) event.currentTarget.form?.requestSubmit();
	}
</script>

<div class="bar">
	<h1>{title}</h1>
	{@render actions?.()}
</div>

<main>{@render children()}</main>

<footer>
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
					value={failed?.text ?? ''}
					autocomplete="off"
					enterkeyhint="send"
					spellcheck="false"
					onkeydown={sendOnEnter}
					{@attach setUp}
				></textarea>
				<button class="button" aria-label="Send" aria-disabled={pending || busy}>
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5m-6 6 6-6 6 6" /></svg>
				</button>
			</div>
		{/snippet}
	</Form>
</footer>

<style>
	.bar,
	main,
	footer {
		width: 100%;
	}

	.bar {
		position: sticky;
		z-index: 1;
		top: 0;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1.25rem;
		min-height: 3.5rem;
		padding-block: 0.35rem;
		background: var(--ground);
	}

	h1 {
		flex: 1;
		min-width: 0;
		margin: 0;
		font: 700 clamp(1.1rem, 4.5vw, 1.5rem) / 1.25 var(--display);
		letter-spacing: -0.03em;
		overflow-wrap: anywhere;
	}

	main {
		display: grid;
		flex: 1 0 auto;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 1.1rem;
		padding-block: 0.75rem 1.25rem;
	}

	footer {
		position: sticky;
		bottom: 0;
		padding-block: 0.6rem max(0.75rem, env(safe-area-inset-bottom));
		background: var(--ground);
	}

	.composer {
		position: relative;
	}

	textarea {
		display: block;
		width: 100%;
		min-height: 3.5rem;
		max-height: 35svh;
		padding: 0.85rem 4rem 0.85rem 1.15rem;
		border: 2px solid var(--line);
		border-radius: 1.75rem;
		background: var(--ground);
		color: inherit;
		font: inherit;
		field-sizing: content;
		resize: none;
	}

	textarea:hover {
		border-color: var(--muted);
	}

	textarea:focus-visible {
		border-color: var(--text);
		outline-width: 1px;
		outline-offset: 0;
	}

	.button {
		position: absolute;
		right: 0.375rem;
		bottom: 0.375rem;
		width: 2.75rem;
		min-height: 2.75rem;
		padding: 0;
		border-radius: 50%;
	}

	.button[aria-disabled='true'] {
		cursor: progress;
		opacity: 0.45;
	}

	svg {
		width: 1.4rem;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.error {
		margin: 0;
		color: var(--error);
		font-weight: 550;
	}
</style>
