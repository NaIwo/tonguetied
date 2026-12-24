<script lang="ts">
	// Where they are in a recording: what is behind them has a tick and can be tapped, what is ahead has
	// to wait.
	import Icon from '#lib/components/Icon.svelte';

	type Props = {
		steps: { name: string; href: string; isNow: boolean; isOver: boolean; canGo: boolean }[];
	};
	let { steps }: Props = $props();
</script>

<ol aria-label="Steps">
	{#each steps as { name, href, isNow, isOver, canGo } (name)}
		<li class={{ now: isNow, over: isOver }} aria-current={isNow ? 'step' : undefined}>
			<svelte:element this={canGo && !isNow ? 'a' : 'span'} href={canGo && !isNow ? href : undefined}>
				{#if isOver && !isNow}<Icon name="check" /><span class="visually-hidden">Done:</span>{/if}
				{name}
			</svelte:element>
		</li>
	{/each}
</ol>

<style>
	ol {
		display: grid;
		grid-auto-columns: minmax(0, 1fr);
		grid-auto-flow: column;
		gap: 0.4rem;
	}

	li {
		border-top: 4px solid var(--ahead);
		color: var(--muted);
		font-size: 0.95rem;
		font-weight: 600;
		line-height: 1.2;
	}

	:is(.now, .over) {
		border-color: var(--text);
	}

	.now {
		color: var(--text);
	}

	li > :global(*) {
		display: flex;
		align-items: center;
		gap: 0.3rem;
		min-height: 2.75rem;
		color: inherit;
		text-decoration: none;
		overflow-wrap: anywhere;
	}

	li > :global(a:hover) {
		color: var(--text);
	}
</style>
