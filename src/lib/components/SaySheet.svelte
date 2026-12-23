<script lang="ts">
	// What "Say it" opens, over the page. The page gets the focus back when it closes.
	import { say, type ToSay } from '#lib/say.svelte.ts';
	import Icon from './Icon.svelte';
	import Pronounce from './Pronounce.svelte';

	let { text, language, meaning, model }: ToSay = $props();

	const show = (dialog: HTMLDialogElement) => {
		dialog.showModal();
		return () => dialog.close();
	};
	const close = () => (say.open = null);
</script>

<!-- What the keys do on the page under it, they do not do in here. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events -->
<dialog
	aria-label="Say it"
	onclose={close}
	onkeydown={(event) => event.stopPropagation()}
	onclick={(event) => event.target === event.currentTarget && close()}
	{@attach show}
>
	<div class="sheet">
		<button type="button" class="round close" aria-label="Close" onclick={close}><Icon name="close" /></button>
		<Pronounce {text} {language} {model}>
			{#if meaning?.text}<p class="muted" lang={meaning.language} dir="auto">{meaning.text}</p>{/if}
		</Pronounce>
	</div>
</dialog>

<style>
	dialog {
		width: min(100%, 32rem);
		max-width: none;
		max-height: 90svh;
		margin: auto auto 0;
		padding: 0;
		border: 0;
		border-radius: 2rem 2rem 0 0;
		background: var(--surface);
		color: var(--text);
		box-shadow: var(--shadow);
		overflow-y: auto;
		overscroll-behavior: contain;
	}

	dialog::backdrop {
		background: #000a;
	}

	.sheet {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		padding: 0.75rem clamp(1.1rem, 5vw, 1.75rem) calc(1.25rem + env(safe-area-inset-bottom));
	}

	.close {
		justify-self: end;
		margin-inline-end: -0.6rem;
	}

	@media (min-width: 40rem) {
		dialog {
			margin: auto;
			border-radius: var(--bubble-large);
		}
	}
</style>
