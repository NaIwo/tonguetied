<script lang="ts">
	// How long something that is being made will still take, in words and as a bar. It counts on by
	// itself from what the server has said last.
	import { describeWait, isLate, shareOf, type Making } from '#lib/making.ts';

	type Props = {
		making: Making;
		/** How much of it is there by now, for whoever is told at once. */
		live?: Pick<Making, 'written' | 'of'> | null;
		/** What they can do meanwhile. */
		then: string;
	};
	let { making, live, then }: Props = $props();

	let now = $state(Date.now());
	const saidAt = $derived.by(() => (void making, Date.now()));
	const soFar = $derived({ ...making, ...live, since: making.since + Math.max(0, now - saidAt) / 1000 });
	$effect(() => {
		const timer = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(timer);
	});
</script>

<p class="muted">{describeWait(soFar)}{isLate(soFar) ? '' : ` ${then}`}</p>
<div class="bar" aria-hidden="true"><i style:width="{Math.round(100 * shareOf(soFar))}%"></i></div>

<style>
	.bar {
		height: 4px;
		border-radius: 2px;
		background: var(--ahead);
		overflow: hidden;
	}

	i {
		display: block;
		height: 100%;
		border-radius: 2px;
		background: var(--text);
		transition: width 1s linear;
	}
</style>
