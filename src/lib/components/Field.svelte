<script lang="ts">
	import { untrack } from 'svelte';
	import { browser } from '$app/env';
	import type { HTMLInputAttributes } from 'svelte/elements';

	type Props = HTMLInputAttributes & {
		name: string;
		label: string;
		/** For a field right under a heading that says the same. */
		hideLabel?: boolean;
		hint?: string;
		error?: string;
		/** More than one makes it a text area of that many lines. */
		rows?: number;
	};
	let {
		name,
		label,
		hideLabel = false,
		hint,
		error,
		rows = 1,
		value,
		type = 'text',
		required = true,
		...rest
	}: Props = $props();

	const id = $props.id();
	// Somebody on a slow connection may have started writing before this script had loaded.
	const early = browser
		? document.querySelector<HTMLInputElement | HTMLTextAreaElement>(`#${CSS.escape(id)}`)?.value
		: undefined;
	const first = untrack(() => value);
	const written = $derived(early && value === first ? early : value);

	const isPassword = $derived(type === 'password');
	const note = $derived(error || hint);

	let visible = $state(false);
	// The button needs JavaScript, so it only appears once JavaScript runs.
	let canToggle = $state(false);

	function setUp(input: HTMLInputElement) {
		canToggle = true;
		const hide = () => (visible = false);
		input.form?.addEventListener('reset', hide);
		return () => input.form?.removeEventListener('reset', hide);
	}
</script>

<div class="field">
	<label for={id} class={{ 'visually-hidden': hideLabel }}>{label}</label>
	<div class="control">
		{#if rows > 1}
			<textarea
				{id}
				{name}
				{rows}
				value={written}
				aria-invalid={error ? 'true' : undefined}
				aria-describedby={note && `${id}-note`}
			></textarea>
		{:else}
			<input
				{...rest}
				{id}
				{name}
				value={written}
				type={isPassword && visible ? 'text' : type}
				class={{ 'with-toggle': isPassword }}
				{required}
				aria-invalid={error ? 'true' : undefined}
				aria-describedby={note && `${id}-note`}
				{@attach setUp}
			/>
		{/if}
		{#if isPassword && canToggle}
			<button
				type="button"
				aria-label="{visible ? 'Hide' : 'Show'} {label.toLowerCase()}"
				onclick={() => (visible = !visible)}
			>
				{visible ? 'Hide' : 'Show'}
			</button>
		{/if}
	</div>
	{#if note}
		<p class={{ error }} id="{id}-note">{note}</p>
	{/if}
</div>

<style>
	.field {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.4rem;
	}

	label {
		font-weight: 650;
	}

	.control {
		position: relative;
	}

	input,
	textarea {
		display: block;
		width: 100%;
		min-height: 3.25rem;
		padding: 0.75rem 1rem;
		border: 2px solid var(--line);
		border-radius: 0.9rem;
		background: var(--ground);
		color: inherit;
		font: inherit;
	}

	textarea {
		resize: vertical;
	}

	input:hover:not([aria-invalid]),
	textarea:hover:not([aria-invalid]) {
		border-color: var(--muted);
	}

	[aria-invalid] {
		border-color: var(--error);
	}

	.with-toggle {
		padding-right: 5.5rem;
	}

	button {
		position: absolute;
		inset: 0.25rem 0.25rem 0.25rem auto;
		min-width: 4.75rem;
		border: 0;
		border-radius: 0.7rem;
		background: none;
		color: var(--muted);
		font: 600 0.9rem var(--body);
		cursor: pointer;
	}

	button:hover {
		color: var(--text);
	}

	p {
		margin: 0;
		color: var(--muted);
		font-size: 0.925rem;
		line-height: 1.45;
		overflow-wrap: anywhere;
	}

	.error {
		color: var(--error);
		font-weight: 550;
	}
</style>
