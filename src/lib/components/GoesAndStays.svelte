<script lang="ts">
	// What a button would delete and what it would not, before anybody presses it.
	import Icon from './Icon.svelte';

	let { goes, stays }: { goes: string[]; stays: string[] } = $props();
</script>

{#snippet list(title: string, items: string[], isKept: boolean)}
	<div class={{ gone: !isKept }}>
		<h2>{title}</h2>
		<ul>
			{#each items as item (item)}
				<li><Icon name={isKept ? 'check' : 'close'} /><span>{item}</span></li>
			{/each}
		</ul>
	</div>
{/snippet}

<div class="both">
	{@render list('Deleted', goes, false)}
	{@render list('Kept', stays, true)}
</div>

<style>
	.both {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
		gap: 1.4rem 2rem;
	}

	h2 {
		font-size: 1.15rem;
	}

	.gone :is(h2, :global(svg)) {
		color: var(--error);
	}

	ul {
		display: grid;
		gap: 0.35rem;
		margin-top: 0.5rem;
	}

	li {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 0.6rem;
		line-height: 1.4;
		overflow-wrap: anywhere;
		text-wrap: pretty;
	}

	li :global(svg) {
		width: 1.1rem;
		height: 1.4em;
	}
</style>
