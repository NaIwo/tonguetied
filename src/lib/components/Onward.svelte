<script lang="ts">
	// What every way of learning ends with: the next step of the unit, and beside it, quietly, what else
	// there is to do here. Today for those who are on no unit.
	import type { Snippet } from 'svelte';
	import type { Step } from '#lib/server/ways.ts';
	import UnitWay from './UnitWay.svelte';

	let { next, children }: { next: Step | null; children?: Snippet } = $props();
</script>

<div class="buttons">
	{#if next}
		<UnitWay {...next} main />
	{:else}
		<a class="button" href="/today">Today</a>
	{/if}
	{@render children?.()}
</div>
