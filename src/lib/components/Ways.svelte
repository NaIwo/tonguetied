<script lang="ts">
	// Every way into a unit, one tap each. The one to take next, if there is one, stands above the others.
	import { page } from '$app/state';
	import Icon from './Icon.svelte';
	import type { Next, Way } from '#lib/server/ways.ts';
	import UnitWay from './UnitWay.svelte';

	type Props = {
		unit: string;
		next?: Next | null;
		/** Something of this unit they are in the middle of, which goes first. */
		begun?: { href: string; way: Way } | null;
	};
	let { unit, next = null, begun = null }: Props = $props();

	const GO_ON = {
		lesson: { name: 'Go on with the lesson', icon: 'lessons' },
		practice: { name: 'Go on practicing', icon: 'practice' },
		listening: { name: 'Go on listening', icon: 'listening' },
		reading: { name: 'Go on reading', icon: 'reading' }
	} as const;
	const WAYS: Way[] = ['lesson', 'practice', 'listening', 'reading'];
	/** Only a script can listen. */
	let isAlive = $state(false);
	$effect(() => {
		isAlive = true;
	});
	const others = $derived(WAYS.filter((way) => begun || way !== next?.main));
	const canTalk = $derived(isAlive && Boolean(page.data.voice?.canTalk));
</script>

{#if begun}
	<a class="button" href={begun.href}><Icon name={GO_ON[begun.way].icon} />{GO_ON[begun.way].name}</a>
{:else if next}<UnitWay way={next.main} {unit} openLesson={next.openLesson} main />{/if}
<div class={['ways', { even: (others.length + Number(canTalk)) % 2 === 0 }]}>
	{#each others as way (way)}
		<UnitWay {way} {unit} openLesson={next?.openLesson} />
	{/each}
	{#if canTalk}<UnitWay way="lesson" {unit} openLesson={next?.openLesson} aloud />{/if}
</div>

<style>
	.ways {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	/* Three in a row, or two when there would be one left, and fewer when the text is very large. */
	.ways > :global(*) {
		flex: 1 1 4.3rem;
		min-width: min-content;
	}

	.even > :global(*) {
		flex-basis: 40%;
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
