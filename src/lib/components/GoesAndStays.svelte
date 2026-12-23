<script lang="ts">
	// What a button would delete and what it would not, before anybody presses it.
	let { goes, stays }: { goes: string[]; stays: string[] } = $props();
</script>

{#snippet list(title: string, items: string[], kind: 'goes' | 'stays')}
	<div class={kind}>
		<h2>{title}</h2>
		<ul>
			{#each items as item (item)}<li>{item}</li>{/each}
		</ul>
	</div>
{/snippet}

<div class="both">
	{@render list('Deleted', goes, 'goes')}
	{@render list('Kept', stays, 'stays')}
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

	.goes h2 {
		color: var(--error);
	}

	ul {
		display: grid;
		gap: 0.35rem;
		margin-top: 0.5rem;
	}

	li {
		line-height: 1.4;
		overflow-wrap: anywhere;
	}
</style>
