<script lang="ts">
	import { tick, type Snippet } from 'svelte';
	import { fromAction } from 'svelte/attachments';
	import { enhance, type SubmitFunction } from '$app/forms';

	type Props = {
		action?: string;
		/** Empty the fields after a successful submit. */
		reset?: boolean;
		/** For forms made of several buttons: a click during a submit is sent next, not ignored. */
		keepLatest?: boolean;
		/** For forms with nothing but choices: every change is saved right away, without a button. */
		saves?: boolean;
		/** For forms with a file in them. */
		files?: boolean;
		/** `choice` is the value of the clicked button until its submit is finished. */
		children: Snippet<[pending: boolean, choice: string | null]>;
	};
	let { action, reset = false, keepLatest = false, saves = false, files = false, children }: Props = $props();

	let pending = $state(false);
	let choice = $state<string | null>(null);
	/** Nothing came back, or an error. The page stays, with all that is on it. */
	let problem = $state('');
	let next: HTMLElement | null = null;

	/** What was picked while something else was on its way. The answer to that picks the old one again. */
	let picked: FormData | null = null;
	/** Of `saves`: what came of the last change. */
	let outcome = $state<'saved' | 'lost' | null>(null);
	let timer: ReturnType<typeof setTimeout> | undefined;

	function show(what: typeof outcome) {
		clearTimeout(timer);
		outcome = what;
		if (what === 'saved') timer = setTimeout(() => (outcome = null), 3000);
	}
	function onchange({ currentTarget: form }: Event & { currentTarget: HTMLFormElement }) {
		if (!saves) return;
		if (pending) picked = new FormData(form);
		else form.requestSubmit();
	}
	function sendPicked(form: HTMLFormElement, action: URL) {
		if (!picked) return false;
		pending = false;
		if (form.isConnected) form.requestSubmit();
		// They have left the page by now.
		else void fetch(action, { method: 'POST', body: picked, headers: { accept: 'application/json' } });
		return true;
	}

	const submit: SubmitFunction = ({ action: address, cancel, submitter, formElement, formData }) => {
		const value = submitter?.getAttribute('value') ?? null;
		if (pending) {
			cancel();
			if (keepLatest) {
				next = submitter;
				choice = value;
			}
			return;
		}
		if (picked) {
			for (const name of [...formData.keys()]) formData.delete(name);
			for (const [name, value] of picked) formData.append(name, value);
			picked = null;
		}
		pending = true;
		problem = '';
		show(null);
		choice = value;
		/** Safari focuses what is around a button that was tapped, and not the button. */
		const field = () => {
			const active = document.activeElement;
			return active?.contains(formElement) ? null : active;
		};
		let focused = field() ?? submitter ?? document.activeElement;
		const place = formElement.closest('[data-message], section, main');

		return async ({ result, update }) => {
			// They may have gone on to another field since.
			focused = field() ?? focused;
			// This answer is about what they have changed since.
			if (sendPicked(formElement, address)) return;
			const isGone = result.type === 'error' && (result.status === 401 || result.status === 404);
			if (result.type !== 'error' || isGone)
				await update({ reset: reset && result.type === 'success' });
			else {
				// An error of the server has a status. What the browser itself runs into has none.
				const message = result.error.message;
				const isOffline = !result.status && message === 'Internal Error';
				problem = isOffline ? 'There is no connection. Try again.' : message;
			}
			pending = false;
			if (sendPicked(formElement, address)) return;
			if (saves) show(result.type === 'success' ? 'saved' : 'lost');
			if (next) {
				const button = next;
				next = null;
				formElement.requestSubmit(button);
				return;
			}
			choice = null;

			// SvelteKit moves focus to the top of the page after a submit; undo that.
			await tick();
			await tick();
			if (result.type === 'failure') {
				const invalid = formElement.querySelector<HTMLElement>('[aria-invalid="true"]');
				// Leaving the field first makes screen readers read the error again.
				invalid?.blur();
				invalid?.focus();
			} else if (document.activeElement === document.body) {
				// What was used may be gone. Then the nearest thing to go on with is next.
				const around = place?.isConnected ? place : document;
				const next =
					focused?.isConnected && focused !== document.body
						? focused
						: (around.querySelector('[data-next]') ?? document.querySelector('main h1'));
				if (next instanceof HTMLElement) next.focus({ preventScroll: true });
			}
		};
	};
</script>

<form
	method="POST"
	{action}
	enctype={files ? 'multipart/form-data' : undefined}
	class={{ saves }}
	aria-busy={pending}
	novalidate
	{onchange}
	{@attach fromAction((form: HTMLFormElement) => enhance(form, submit))}
>
	{@render children(pending, choice)}
	{#if problem}
		<p class="error" role="alert">{problem}</p>
		{#if saves}<button class="button quiet">Save</button>{/if}
	{/if}
	{#if saves}
		<noscript><button class="button quiet">Save</button></noscript>
		<div class="outcome">
			<p class={{ lost: outcome === 'lost' }} role="status">
				{outcome === 'saved' ? 'Saved' : outcome === 'lost' ? 'Not saved' : ''}
			</p>
		</div>
	{/if}
</form>

<style>
	.saves {
		position: relative;
	}

	form {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.25rem;
	}

	.button {
		justify-self: start;
	}

	/* At the top right, where it moves nothing, and in sight as long as the form is. */
	.outcome {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	.outcome p {
		position: sticky;
		top: 0.75rem;
		width: fit-content;
		margin-inline-start: auto;
		padding-inline-start: 0.75rem;
		background: var(--surface);
		color: var(--success);
		font-weight: 600;
	}

	.outcome .lost {
		color: var(--error);
	}
</style>
