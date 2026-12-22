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
		/** `choice` is the value of the clicked button until its submit is finished. */
		children: Snippet<[pending: boolean, choice: string | null]>;
	};
	let { action, reset = false, keepLatest = false, children }: Props = $props();

	let pending = $state(false);
	let choice = $state<string | null>(null);
	let next: HTMLElement | null = null;

	const submit: SubmitFunction = ({ cancel, submitter, formElement }) => {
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
		choice = value;
		const focused = document.activeElement;

		return async ({ result, update }) => {
			await update({ reset: reset && result.type === 'success' });
			pending = false;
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
			} else if (focused instanceof HTMLElement && document.activeElement === document.body) {
				focused.focus({ preventScroll: true });
			}
		};
	};
</script>

<form
	method="POST"
	{action}
	aria-busy={pending}
	novalidate
	{@attach fromAction((form: HTMLFormElement) => enhance(form, submit))}
>
	{@render children(pending, choice)}
</form>

<style>
	form {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.25rem;
	}
</style>
