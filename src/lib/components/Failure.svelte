<script lang="ts">
	// Why Claude did not do something, with the way out when there is one.
	import type { Snippet } from 'svelte';
	import { CLAUDE_SIGNED_OUT } from '#lib/failures.ts';

	let { reason, children }: { reason: string; children?: Snippet } = $props();
</script>

<div class="failure">
	<p class="error" role="alert">{reason}</p>
	{#if reason === CLAUDE_SIGNED_OUT}
		<a class="button quiet" href="/settings/claude">Connect Claude</a>
	{:else}
		{@render children?.()}
	{/if}
</div>

<style>
	.failure {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.6rem 1.25rem;
	}
</style>
