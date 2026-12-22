<script lang="ts">
	// A conversation: a bar that stays at the top, the messages, and a field that stays at the bottom.
	import type { Snippet } from 'svelte';
	import type { TeacherStyle } from '#lib/teacher-styles.ts';
	import { MESSAGE_MAX } from '#lib/validation.ts';
	import Face from './Face.svelte';
	import Form from './Form.svelte';

	type Props = {
		title: string;
		titleLang?: string;
		/** Whose face is next to the title. */
		character?: TeacherStyle;
		/** Puts what there is in the middle of the page, as long as it is little. */
		centered?: boolean;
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
		/** Lies over the end of the messages, right above the field. */
		above?: Snippet;
		children: Snippet;
	};
	let {
		title,
		titleLang,
		character,
		centered = false,
		actions,
		action,
		busy,
		language,
		failed,
		above,
		children
	}: Props = $props();

	function setUp(field: HTMLTextAreaElement) {
		// On a phone this would open the keyboard over the conversation.
		if (matchMedia('(pointer: fine)').matches) field.focus({ preventScroll: true });
	}

	/** Keeps the messages where they were when a longer text makes the field grow over them. */
	function makeRoom(footer: HTMLElement) {
		let height = footer.offsetHeight;
		const observer = new ResizeObserver(() => {
			const grown = footer.offsetHeight - height;
			height += grown;
			if (grown > 0) scrollBy(0, grown);
		});
		observer.observe(footer);
		return () => observer.disconnect();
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

<div class="bar">
	{#if character}<div class="face"><Face {character} talking={busy} /></div>{/if}
	<h1 tabindex="-1" lang={titleLang}>{title}</h1>
	{@render actions?.()}
</div>

<main class={{ centered }}>{@render children()}</main>

<footer {@attach makeRoom}>
	{#if above}<div class="above">{@render above()}</div>{/if}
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
				<button
					class="button"
					aria-label="Send"
					aria-disabled={pending || busy}
					onclick={skipEmpty}
				>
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
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0 0.75rem;
		min-height: 3.5rem;
		padding-block: 0.35rem;
		background: var(--ground);
	}

	/* Not on a low screen, such as a phone with its keyboard open. */
	@media (min-height: 30rem) {
		.bar {
			position: sticky;
			z-index: 1;
			top: 0;
		}
	}

	h1 {
		display: -webkit-box;
		flex: 1 1 8rem;
		min-width: 0;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		margin: 0;
		font: 700 clamp(1.1rem, 4.5vw, 1.5rem) / 1.25 var(--display);
		letter-spacing: -0.015em;
		overflow-wrap: anywhere;
	}

	.face {
		width: 2.4rem;
	}

	main {
		display: grid;
		flex: 1 0 auto;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 1.4rem;
		padding-block: 0.75rem 1.25rem;
	}

	.centered {
		align-content: center;
	}

	footer {
		position: sticky;
		z-index: 2;
		bottom: 0;
		padding-block: 0.6rem max(0.75rem, env(safe-area-inset-bottom));
		background: var(--ground);
	}

	.above {
		position: absolute;
		bottom: 100%;
		width: 100%;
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
		background: var(--surface);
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
