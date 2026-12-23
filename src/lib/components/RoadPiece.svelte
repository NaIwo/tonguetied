<script lang="ts">
	// A piece of the road, with where they are in the middle of it, as a link to all of it.
	import type { Snippet } from 'svelte';
	import { around, STATE_NAMES, swing, walked, type StopState } from '#lib/road.ts';
	import Icon from './Icon.svelte';

	type Props = {
		stops: { id: string; title: string; state: StopState }[];
		href: string;
		/** Who stands where they are. */
		children: Snippet;
	};
	let { stops, href, children }: Props = $props();

	const MOST = 5;
	const at = $derived(Math.max(0, stops.findIndex(({ state }) => state === 'now')));
	const { from, shown } = $derived(around(stops, at, MOST));
	const isWalked = $derived(walked(stops.map(({ state }) => state)));
	/** On a field of 100 by 100, one after the other a little higher and a little lower. */
	const points = $derived(
		shown.map((_, index) => ({
			x: ((index + 0.5) / shown.length) * 100,
			y: (from + index) % 2 ? 66 : 38
		}))
	);
	/** From one edge to the other, unless it begins here. */
	const lines = $derived.by(() => {
		const [first, last] = [points[0]!, points.at(-1)!];
		const before = from ? [{ x: first.x - 100 / shown.length, y: first.y === 66 ? 38 : 66 }] : [{ x: first.x - 6, y: first.y }];
		const all = [...before, ...points, { x: last.x + 100 / shown.length, y: last.y === 66 ? 38 : 66 }];
		return swing(all);
	});
</script>

<a class="piece" {href} aria-label="Path, {at + 1} of {stops.length}">
	<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
		<!-- In one piece, as there would be seams. -->
		<path d="{lines[0]?.from}{lines.map(({ to }) => to).join('')}" />
		{#each lines as line, index (index)}
			{#if isWalked[from + index]}<path class={['walked', { last: from + index === at }]} d="{line.from}{line.to}" />{/if}
		{/each}
	</svg>
	{#each shown as { id, state }, index (id)}
		<span class={['mark', state]} style:left="{points[index]?.x}%" style:top="{points[index]?.y}%">
			{#if state === 'now'}
				{@render children()}
			{:else if state}
				<Icon name={state === 'skipped' ? 'skip' : 'check'} />
				<span class="visually-hidden">{STATE_NAMES[state]}</span>
			{:else}
				{from + index + 1}
			{/if}
		</span>
	{/each}
</a>

<style>
	.piece {
		position: relative;
		display: block;
		height: 6.2rem;
		overflow: hidden;
		color: var(--muted);
		text-decoration: none;
	}

	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}

	path {
		fill: none;
		stroke: var(--raised);
		stroke-width: 2.1rem;
		vector-effect: non-scaling-stroke;
	}

	.walked {
		stroke: var(--text);
	}

	/* Its end looks out from behind the teacher. */
	.last {
		stroke-linecap: round;
	}

	.mark {
		position: absolute;
		display: grid;
		place-items: center;
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 50%;
		font: 700 1.05rem / 1 var(--display);
		translate: -50% -50%;
	}

	.mark > :global(svg) {
		stroke-width: 3;
	}

	:is(.done, .claimed, .skipped) {
		background: var(--text);
		color: var(--ground);
	}

	.now {
		width: 3.4rem;
		height: auto;
		margin-top: -0.2rem;
		border-radius: 0;
	}

	.now > :global(svg) {
		stroke-width: 0;
		filter: drop-shadow(0 0 0.2rem var(--ground));
	}
</style>
