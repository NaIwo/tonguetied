<script lang="ts">
	// The steps of a topic, in their order: what is behind them, where they are, and one tap into each.
	// On Today each leads to its place. On the path it begins at once, and the one to take stands above.
	import { page } from '$app/state';
	import { placeOf } from '#lib/modes.ts';
	import type { Steps, Way } from '#lib/server/ways.ts';
	import { STEPS } from '#lib/steps.ts';
	import Icon from './Icon.svelte';
	import UnitWay from './UnitWay.svelte';

	type Props = {
		unit: string;
		steps: Steps;
		/** The one to take now. */
		now?: Way | null;
		toPlaces?: boolean;
	};
	let { unit, steps, now = null, toPlaces = false }: Props = $props();

	/** Only a script can listen. */
	let isAlive = $state(false);
	$effect(() => {
		isAlive = true;
	});
	const canTalk = $derived(isAlive && Boolean(page.data.voice?.canTalk));
	const first = $derived(toPlaces ? undefined : steps.find(({ way }) => way === now));
</script>

{#if first}
	{const { way, href } = $derived(first)}
	<UnitWay {way} {unit} {href} aloud={canTalk && way === 'lesson'}>
		{#snippet children(pending)}
			<Icon name={STEPS[way].icon} />{pending ? 'Starting…' : href ? STEPS[way].goOn : STEPS[way].start}
		{/snippet}
	</UnitWay>
{/if}
<ol role="list">
	{#each steps as { way, isDone, href }, index (way)}
		{#snippet children()}
			<span class="mark"><Icon name={isDone && way !== now ? 'check' : STEPS[way].icon} /></span>
			<span><span class="visually-hidden">Step {index + 1}:</span> {STEPS[way].name}<span class="visually-hidden">{isDone ? ', done' : ''}</span></span>
		{/snippet}
		<li class={{ done: isDone, now: way === now }} aria-current={way === now ? 'step' : undefined}>
			{#if toPlaces}
				<a class="step" href={placeOf(way)}>{@render children()}</a>
			{:else}
				<UnitWay {way} {unit} {href} aloud={canTalk && way === 'lesson'} looks="step" {children} />
			{/if}
		</li>
	{/each}
</ol>

<style>
	ol {
		display: grid;
		/* All five fit next to each other on the smallest phone, and wrap when the text is very large. */
		grid-template-columns: repeat(auto-fit, minmax(max(2.7rem, 16%), 1fr));
		gap: 0.5rem clamp(0.25rem, 1.3vw, 0.5rem);
	}

	li :global(.step) {
		display: grid;
		justify-items: center;
		gap: 0.35rem;
		width: 100%;
		padding: 0;
		border: 0;
		background: none;
		color: var(--muted);
		font: 600 clamp(0.74rem, 3.6vw, 0.95rem) / 1.3 var(--body);
		text-decoration: none;
		cursor: pointer;
	}

	.mark {
		display: grid;
		place-items: center;
		width: 100%;
		height: 3rem;
		border-radius: var(--bubble);
		background: var(--raised);
	}

	.mark :global(svg) {
		width: 1.35rem;
		height: 1.35rem;
	}

	li :global(.step:hover),
	.now :global(.step) {
		color: var(--text);
	}

	.done .mark {
		background: none;
		box-shadow: inset 0 0 0 2px var(--ahead);
	}

	.now .mark {
		background: var(--text);
		box-shadow: none;
		color: var(--ground);
	}
</style>
