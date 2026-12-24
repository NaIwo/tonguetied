<script lang="ts">
	// What every way of learning ends with: the next step of the unit, and beside it, quietly, what else
	// there is to do here. Today for those who are on no unit.
	import type { Snippet } from 'svelte';
	import type { Step } from '#lib/server/ways.ts';
	import Icon from './Icon.svelte';
	import UnitWay from './UnitWay.svelte';

	let { next, children }: { next: Step | null; children?: Snippet } = $props();
	const step = $derived((next?.steps.findIndex(({ way }) => way === next.way) ?? -1) + 1);
	/** Once all of them are behind them, they take them in turns. */
	const isNew = $derived(next?.steps.some(({ isDone }) => !isDone));
</script>

{#if next?.turn}
	<p class="muted">
		{#if next.turn.done}
			<span><Icon name="check" /><span class="visually-hidden">Done:</span> {next.turn.done}</span>
		{/if}
		<span>Next: {next.turn.next}</span>
	</p>
{/if}
<div class="buttons">
	{#if next}
		<UnitWay way={next.way} unit={next.unit} openLesson={next.openLesson} step={isNew ? step : undefined} main />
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
