<script lang="ts">
	// Says that an account is connected. Whoever has just done it is brought here, see `Form`.
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';

	/** More than the one word. */
	let { children }: { children?: Snippet } = $props();
</script>

<p
	tabindex="-1"
	data-next
	onfocus={({ currentTarget }) => currentTarget.scrollIntoView({ block: 'nearest' })}
>
	<Icon name="check" />
	<span>{#if children}{@render children()}{:else}Connected{/if}</span>
</p>

<style>
	p {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		/* With the heading above it. */
		scroll-margin-block: 5rem;
		font: 650 1.2rem var(--display);
	}

	p :global(svg) {
		flex: none;
		color: var(--success);
	}
</style>
