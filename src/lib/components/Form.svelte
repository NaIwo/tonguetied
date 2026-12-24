<script lang="ts">
	import { tick, untrack, type Snippet } from 'svelte';
	import { fromAction } from 'svelte/attachments';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { refreshAll } from '$app/navigation';
	import { atOnce } from '#lib/refresh.ts';

	type Props = {
		action?: string;
		/** Empty the fields after a successful submit. */
		reset?: boolean;
		/** For forms made of several buttons: a click during a submit is sent next, not ignored. */
		keepLatest?: boolean;
		/** For forms with nothing but choices: every change is saved right away, without a button. */
		saves?: boolean;
		/** Whether that has just happened, for those without JavaScript. */
		saved?: boolean | undefined;
		/** They stay where they are, although the form belongs to another page. */
		stays?: boolean;
		/** For forms with a file in them. */
		files?: boolean;
		/** `choice` is the value of the clicked button until its submit is finished. */
		children: Snippet<[pending: boolean, choice: string | null]>;
	};
	let {
		action,
		reset = false,
		keepLatest = false,
		saves = false,
		saved = false,
		stays = false,
		files = false,
		children
	}: Props = $props();

	let pending = $state(false);
	let choice = $state<string | null>(null);
	/** Nothing came back, or an error. The page stays, with all that is on it. */
	let problem = $state('');
	/** What they have pressed or picked while something else was on its way, as it was then. */
	let next: { button: HTMLElement | null; data: FormData; address: URL } | null = null;

	/** Of `saves`: what came of the last change. */
	let outcome = $state<'saved' | 'lost' | null>(untrack(() => saved) ? 'saved' : null);
	let timer: ReturnType<typeof setTimeout> | undefined;

	function show(what: typeof outcome) {
		clearTimeout(timer);
		outcome = what;
		if (what === 'saved') timer = setTimeout(() => (outcome = null), 3000);
	}

	const submit: SubmitFunction = ({ action: address, cancel, submitter, formElement, formData }) => {
		const value = submitter?.getAttribute('value') ?? null;
		if (pending) {
			cancel();
			if (keepLatest || saves) {
				next = { button: submitter, data: formData, address };
				choice = value;
			}
			return;
		}
		if (next) {
			// An answer that came in between may have changed the fields.
			for (const name of [...formData.keys()]) formData.delete(name);
			for (const [name, one] of next.data) formData.append(name, one);
			next = null;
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
		const path = location.pathname;

		const submitNext = () => {
			if (!next) return false;
			pending = false;
			if (formElement.isConnected) formElement.requestSubmit(next.button);
			// They have left the page by now.
			else void fetch(next.address, { method: 'POST', body: next.data, headers: { accept: 'application/json' } });
			return true;
		};

		return async ({ result, update }) => {
			// They may have gone on to another field since.
			focused = field() ?? focused;
			// The answer to the last one must not change what they have picked since.
			if (result.type === 'success' && submitNext()) return;
			const isGone = result.type === 'error' && (result.status === 401 || result.status === 404);
			if (result.type !== 'error' || isGone) {
				const isDone = result.type === 'success' || result.type === 'redirect';
				await atOnce(() =>
					stays && isDone ? refreshAll() : update({ reset: reset && result.type === 'success' })
				);
				// SvelteKit keeps what another page has refused to itself.
				if (result.type === 'failure' && address.pathname !== location.pathname)
					problem = String(result.data?.error ?? 'Something went wrong.');
			} else {
				// An error of the server has a status. What the browser itself runs into has none.
				const message = result.error.message;
				const isOffline = !result.status && message === 'Internal Error';
				problem = isOffline ? 'There is no connection. Try again.' : message;
			}
			if (submitNext()) return;
			pending = false;
			if (saves) show(result.type === 'success' ? 'saved' : 'lost');
			choice = null;

			// SvelteKit moves focus to the top of the page after a submit; undo that.
			await tick();
			await tick();
			const invalid = formElement.querySelector<HTMLElement>('[aria-invalid="true"]');
			if (result.type === 'failure' && invalid) {
				// Leaving the field first makes screen readers read the error again.
				invalid.blur();
				invalid.focus();
			} else if (document.activeElement === document.body) {
				// What was used may be gone or over. Then the nearest thing to go on with is next.
				const around = place?.isConnected ? place : location.pathname === path ? document : null;
				const next =
					focused?.isConnected && !focused.matches(':disabled')
						? focused
						: (around?.querySelector('[data-next]') ?? document.querySelector('main h1'));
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
	autocomplete={saves ? 'off' : undefined}
	novalidate
	onchange={({ currentTarget }) => saves && currentTarget.requestSubmit()}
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
