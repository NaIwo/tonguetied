<script lang="ts">
	// What somebody who has only just begun has never been shown, with what it means, before they need it.
	type Props = {
		items: { text: string; means: string }[];
		/** What has no meaning yet is about to get one. */
		isComing?: boolean;
		learning: string;
		native: string;
	};
	let { items, isComing = false, learning, native }: Props = $props();
	const shown = $derived(items.filter(({ means }) => means || isComing));
	/** What is below must not move, as somebody may be reading it. */
	let height = $state(0);
	let room = $state(0);
	$effect(() => {
		if (height > room) room = height;
	});
</script>

{#if shown.length || room}
	<dl aria-label="New here" bind:clientHeight={height} style:min-height="{room}px">
		{#each shown as { text, means }, index (index)}
			<div>
				<dt lang={learning} dir="auto">{text}</dt>
				<dd lang={native} dir="auto">{means || '…'}</dd>
			</div>
		{/each}
	</dl>
{/if}

<style>
	dl {
		display: grid;
		align-content: start;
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
