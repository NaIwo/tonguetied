<script lang="ts">
	// What every way of learning ends with: the next step of the unit, and beside it, quietly, what else
	// there is to do here. Today for those who are on no unit.
	import type { Snippet } from 'svelte';
	import type { Step } from '#lib/server/ways.ts';
	import { STEPS } from '#lib/steps.ts';
	import Icon from './Icon.svelte';
	import UnitWay from './UnitWay.svelte';

	let { next, children }: { next: Step | null; children?: Snippet } = $props();
	const step = $derived((next?.steps.findIndex(({ way }) => way === next.way) ?? -1) + 1);
	/** Once all of them are behind them, they take them in turns. */
	const isNew = $derived(next?.steps.some(({ isDone }) => !isDone));
</script>

{#if next}
	{const { turn, href, way, what, minutes, open } = $derived(next)}
	<p class="muted">
		{#if open && !turn}<span>Still open in this topic: {open.charAt(0).toLowerCase() + open.slice(1)}</span>{/if}
		{#if turn?.done}
			<span><Icon name="check" /><span class="visually-hidden">Done:</span> {turn.done}</span>
		{/if}
		<span>Next: {turn?.next ?? STEPS[way].title.toLowerCase()}{#if !href}{what && ` · ${what}`} · about {minutes} min{/if}</span>
	</p>
{/if}
<div class="buttons">
	{#if next}
		{const { way, unit, href } = $derived(next)}
		<UnitWay {way} {unit} {href}>
			{#snippet children(pending)}
				<Icon name={STEPS[way].icon} />{pending
					? 'Starting…'
					: href
						? STEPS[way].goOn
						: isNew
							? `Step ${step}: ${STEPS[way].name}`
							: STEPS[way].start}
			{/snippet}
		</UnitWay>
	{:else}
		<a class="button" href="/today">Today</a>
	{/if}
	{@render children?.()}
</div>

<style>
	p,
	p > span {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.2rem 1rem;
	}

	p > span {
		gap: 0.35rem;
	}
</style>
