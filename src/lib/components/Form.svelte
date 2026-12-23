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
		/** For forms with a file in them. */
		files?: boolean;
		/** `choice` is the value of the clicked button until its submit is finished. */
		children: Snippet<[pending: boolean, choice: string | null]>;
	};
	let { action, reset = false, keepLatest = false, files = false, children }: Props = $props();

	let pending = $state(false);
	let choice = $state<string | null>(null);
	/** Nothing came back, or an error. The page stays, with all that is on it. */
	let problem = $state('');
	/** What to submit next. Null for a form that saves itself, without a button. */
	let next: HTMLElement | null | undefined;

	const submit: SubmitFunction = ({ action, cancel, submitter, formElement }) => {
		const value = submitter?.getAttribute('value') ?? null;
		if (pending) {
			cancel();
			if (keepLatest) {
				next = submitter;
				choice = value;
			}
			return;
		}
		pending = true;
		problem = '';
		choice = value;
		// Safari does not focus a button that is tapped, but what is around it.
		const active = document.activeElement;
		const focused = active?.contains(formElement) ? submitter : active;
		const place = formElement.closest('[data-message], section, main');

		const submitNext = () => {
			if (next === undefined) return false;
			const button = next;
			next = undefined;
			pending = false;
			formElement.requestSubmit(button);
			return true;
		};

		return async ({ result, update }) => {
			// The answer to the last one must not change what they have picked since.
			if (result.type === 'success' && submitNext()) return;
			const isGone = result.type === 'error' && (result.status === 401 || result.status === 404);
			if (result.type !== 'error' || isGone) {
				await update({ reset: reset && result.type === 'success' });
				// SvelteKit keeps what another page has refused to itself.
				if (result.type === 'failure' && action.pathname !== location.pathname)
					problem = String(result.data?.error ?? 'Something went wrong.');
			} else {
				// An error of the server has a status. What the browser itself runs into has none.
				const message = result.error.message;
				const isOffline = !result.status && message === 'Internal Error';
				problem = isOffline ? 'There is no connection. Try again.' : message;
			}
			if (submitNext()) return;
			pending = false;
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
					focused?.isConnected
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
	aria-busy={pending}
	novalidate
	{@attach fromAction((form: HTMLFormElement) => enhance(form, submit))}
>
	{@render children(pending, choice)}
	{#if problem}<p class="error" role="alert">{problem}</p>{/if}
</form>

<style>
	form {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.25rem;
	}
</style>
