<script lang="ts">
	// What a unit of the path is for, with a mark on what the learner has shown already.
	import Icon from './Icon.svelte';

	/** `begun` has gone well before, but not often enough to be sure of it. */
	type State = 'open' | 'begun' | 'shown';
	let { can }: { can: { text: string; state: State }[] } = $props();
	const NAMES: Record<State, string> = { open: '', begun: ', shown once', shown: ', shown' };
</script>

<ul>
	{#each can as { text, state } (text)}
		<li class={state}>
			{#if state === 'shown'}<Icon name="check" />{:else}<i></i>{/if}
			<span>{text}<span class="visually-hidden">{NAMES[state]}</span></span>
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
		width: 0.7rem;
		height: 0.7rem;
		margin-top: 0.35em;
		border: 2px solid var(--line);
		border-radius: 50% 50% 50% 0;
	}

	.begun i {
		border-color: var(--text);
		background: linear-gradient(to top, var(--text) 50%, transparent 50%);
	}
</style>
