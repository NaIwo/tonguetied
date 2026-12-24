<script lang="ts">
	// What somebody who has only just begun has never been shown, with what it means, before they need it.
	type Props = { items: { text: string; means: string }[]; learning: string; native: string };
	let { items, learning, native }: Props = $props();
</script>

{#if items.length}
	<dl aria-label="New here">
		{#each items as { text, means }, index (index)}
			<div>
				<dt lang={learning} dir="auto">{text}</dt>
				<dd lang={native} dir="auto">{means}</dd>
			</div>
		{/each}
	</dl>
{/if}

<style>
	dl {
		display: grid;
		gap: 0.35rem;
		margin: 0;
		font-size: 1rem;
		text-align: start;
	}

	dl::before {
		content: 'New here' / '';
		font-size: 0.875rem;
		opacity: 0.75;
	}

	div {
		display: flex;
		flex-wrap: wrap;
		gap: 0 0.6rem;
	}

	dt {
		font-weight: 650;
	}

	dd {
		margin: 0;
	}
</style>
