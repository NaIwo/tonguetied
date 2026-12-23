<script lang="ts">
	// What a unit of the path is for, with a mark on what the learner has shown already.
	import Icon from './Icon.svelte';

	let { can }: { can: { text: string; isShown: boolean }[] } = $props();
</script>

<ul>
	{#each can as { text, isShown } (text)}
		<li class={{ shown: isShown }}>
			{#if isShown}<Icon name="check" />{:else}<i></i>{/if}
			<span>{text}{#if isShown}<span class="visually-hidden">, shown</span>{/if}</span>
		</li>
	{/each}
</ul>

<style>
	ul {
		display: grid;
		gap: 0.45rem;
	}

	li {
		display: grid;
		grid-template-columns: 1.1rem minmax(0, 1fr);
		gap: 0.7rem;
		line-height: 1.4;
	}

	li :global(svg) {
		width: 1.1rem;
		height: 1.4em;
		stroke-width: 3;
	}

	.shown {
		color: var(--muted);
	}

	i {
		justify-self: center;
		width: 0.55rem;
		height: 0.55rem;
		margin-top: 0.45em;
		border: 2px solid var(--line);
		border-radius: 50% 50% 50% 0;
	}
</style>
