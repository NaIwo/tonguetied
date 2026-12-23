<script lang="ts">
	// Browsers write on the button of a file field in their own language. This is one in ours.
	import type { Snippet } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import type { HTMLInputAttributes } from 'svelte/elements';

	type Props = Omit<HTMLInputAttributes, 'type' | 'children'> & {
		/** What it is for, for screen readers. */
		'aria-label': string;
		input?: HTMLInputElement;
		/** For files that were chosen before the script had loaded. */
		early: Attachment<HTMLInputElement>;
		/** What to choose. */
		children?: Snippet;
	};
	let { input = $bindable(), early, multiple, children, ...rest }: Props = $props();
</script>

<label>
	<input type="file" {multiple} bind:this={input} {...rest} {@attach early} />
	<span class="button quiet" aria-hidden="true">{multiple ? 'Choose files' : 'Choose a file'}</span>
	{#if children}<span class="muted">{@render children()}</span>{/if}
</label>

<style>
	label {
		position: relative;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1.25rem;
		cursor: pointer;
	}

	/* Without a script nothing else tells which files were chosen, so there the browser's own stays. */
	@media (scripting: none) {
		.button {
			display: none;
		}
	}

	@media not (scripting: none) {
		input {
			position: absolute;
			inset: 0;
			opacity: 0;
			/* The label opens it, wherever it is tapped. */
			pointer-events: none;
		}

		input:focus-visible + .button {
			outline: 3px solid var(--text);
			outline-offset: 3px;
		}
	}
</style>
