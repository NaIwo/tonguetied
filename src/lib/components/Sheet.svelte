<script lang="ts">
	// A question before something is made, over the place it belongs to. It has an address below that of
	// the place, whose layout shows what is under it, so it opens without JavaScript, too. What has to
	// stay in sight at the bottom goes into an element with the class `foot`.
	import type { Snippet } from 'svelte';
	import { afterNavigate, goto } from '$app/navigation';
	import Icon from './Icon.svelte';

	type Props = {
		title: string;
		titleLang?: string;
		/** Where it belongs, above the title. */
		kicker?: string;
		/** The place under it. */
		back: string;
		children: Snippet;
	};
	let { title, titleLang, kicker, back, children }: Props = $props();
	const id = $props.id();

	/** Whether the place is where the browser goes back to. */
	let isOnTop = false;
	afterNavigate(({ from }) => (isOnTop ||= from?.url.pathname === back));

	let isLeaving = false;
	function leave() {
		if (isLeaving) return;
		isLeaving = true;
		if (isOnTop) history.back();
		else void goto(back, { replace: true, reset: false });
	}

	const show = (dialog: HTMLDialogElement) => {
		const address = location.href;
		// It is there already, but nothing keeps them inside.
		dialog.removeAttribute('open');
		dialog.showModal();
		return () => {
			isLeaving = true;
			dialog.close();
			// Whoever closes it goes on from the row that leads here.
			[...document.links].find(({ href }) => href === address)?.focus({ preventScroll: true });
		};
	};
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events -->
<dialog
	open
	aria-labelledby={id}
	oncancel={(event) => {
		event.preventDefault();
		leave();
	}}
	onclose={leave}
	onclick={(event) => event.target === event.currentTarget && leave()}
	{@attach show}
>
	<div class="sheet">
		<div class="head">
			<div>
				{#if kicker}<p class="muted">{kicker}</p>{/if}
				<!-- svelte-ignore a11y_autofocus -->
				<h2 {id} lang={titleLang} dir="auto" tabindex="-1" autofocus>{title}</h2>
			</div>
			<a
				class="round"
				href={back}
				aria-label="Close"
				onclick={(event) => {
					event.preventDefault();
					leave();
				}}><Icon name="close" /></a
			>
		</div>
		{@render children()}
	</div>
</dialog>

<style>
	dialog {
		position: fixed;
		z-index: 8;
		inset: auto 0 0;
		width: 100%;
		max-width: none;
		max-height: 100svh;
		margin: 0;
		padding: 0;
		border: 0;
		border-radius: 2rem 2rem 0 0;
		background: var(--surface);
		color: var(--text);
		overflow-y: auto;
		overscroll-behavior: contain;
	}

	dialog::backdrop {
		background: rgb(10 9 9 / 0.72);
	}

	/* Without JavaScript there is no backdrop. */
	dialog:not(:modal) {
		box-shadow: 0 0 0 100vmax rgb(10 9 9 / 0.72);
	}

	.sheet {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.4rem;
		padding: 1.5rem var(--gutter) 0;
	}

	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}

	h2 {
		font-size: 1.75rem;
		line-height: 1.15;
	}

	.round {
		align-self: start;
		margin-inline-end: -0.6rem;
	}

	.sheet :global(form) {
		gap: 1.4rem;
	}

	/* On a low screen the rest goes on under it. */
	.sheet :global(.foot) {
		position: sticky;
		z-index: 1;
		bottom: 0;
		display: grid;
		gap: 0.5rem;
		margin-inline: calc(-1 * var(--gutter));
		padding: 0.6rem var(--gutter) calc(1.4rem + env(safe-area-inset-bottom));
		background: var(--surface);
	}

	.sheet :global(.foot .button) {
		width: 100%;
	}

	.sheet:not(:has(:global(.foot))) {
		padding-bottom: calc(1.6rem + env(safe-area-inset-bottom));
	}

	@media (min-width: 64rem) {
		dialog {
			--gutter: 2rem;

			inset: 0 0 0 var(--side);
			width: 30rem;
			height: fit-content;
			max-height: calc(100svh - 2rem);
			margin: auto;
			border-radius: var(--bubble-large);
		}

		.sheet {
			padding-top: 2rem;
		}
	}
</style>
