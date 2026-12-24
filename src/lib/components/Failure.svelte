<script lang="ts">
	// Why Claude did not do something, with the way out when there is one.
	import type { Snippet } from 'svelte';
	import { CLAUDE_SIGNED_OUT } from '#lib/failures.ts';

	let { reason, children }: { reason: string; children?: Snippet } = $props();
	const isSignedOut = $derived(reason === CLAUDE_SIGNED_OUT);
	/** The button says it. */
	const said = $derived(children ? reason.replace(/ Try again\.$/, '') : reason);
</script>

<div class={{ failure: true, 'signed-out': isSignedOut }}>
	<p class="error" role="alert">{said}</p>
	{#if isSignedOut}
		<a class="button" href="/settings/claude">Connect Claude</a>
	{/if}
	{@render children?.()}
</div>

<style>
	.failure {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.6rem 1.25rem;
	}

	/* Two buttons stay next to each other. */
	.failure:has(> :global(form + form)) .error {
		flex-basis: 100%;
	}

	/* Nothing else helps before that. */
	.signed-out > :global(form .button) {
		background: var(--raised);
		color: var(--text);
	}
</style>
