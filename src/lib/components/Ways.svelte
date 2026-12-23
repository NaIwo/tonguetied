<script lang="ts">
	// Every way into a unit, one tap each. The one to take next, if there is one, stands above the others.
	import { page } from '$app/state';
	import type { Next, Way } from '#lib/server/ways.ts';
	import UnitWay from './UnitWay.svelte';

	let { unit, next = null }: { unit: string; next?: Next | null } = $props();

	const WAYS: Way[] = ['lesson', 'practice', 'listening', 'reading'];
	/** Only a script can listen. */
	let isAlive = $state(false);
	$effect(() => {
		isAlive = true;
	});
	const others = $derived(WAYS.filter((way) => way !== next?.main));
	const canTalk = $derived(isAlive && Boolean(page.data.voice?.canTalk));
</script>

{#if next}<UnitWay way={next.main} {unit} openLesson={next.openLesson} main />{/if}
<div class={['ways', { even: (others.length + Number(canTalk)) % 2 === 0 }]}>
	{#each others as way (way)}
		<UnitWay {way} {unit} openLesson={next?.openLesson} />
	{/each}
	{#if canTalk}<UnitWay way="lesson" {unit} openLesson={next?.openLesson} aloud />{/if}
</div>

<style>
	.ways {
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		gap: 0.5rem;
	}

	/* Three in a row, or two when there would be one left. */
	.ways > :global(*) {
		grid-column: span 2;
	}

	.even > :global(*) {
		grid-column: span 3;
	}

	.ways > :global(:nth-child(n + 4):nth-last-child(-n + 2)) {
		grid-column: span 3;
	}

	.ways :global(.button) {
		width: 100%;
		height: 100%;
		padding: 0.65rem 0.25rem;
		border-radius: var(--bubble);
		font-size: 1rem;
	}

	.ways:not(.even) :global(.button) {
		flex-direction: column;
		gap: 0.3rem;
	}
</style>
