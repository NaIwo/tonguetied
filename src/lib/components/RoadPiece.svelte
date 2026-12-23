<script lang="ts">
	// A piece of the road through a chapter, with where they are in the middle of it, as a link to all of it.
	import type { Snippet } from 'svelte';
	import { around, STATE_NAMES, swing, walked, type StopState } from '#lib/road.ts';
	import Icon from './Icon.svelte';

	type Props = {
		/** Of the chapter. */
		title: string;
		stops: { id: string; title: string; state: StopState; isReview: boolean }[];
		href: string;
		/** Who stands where they are. */
		children: Snippet;
	};
	let { title, stops, href, children }: Props = $props();

	const MOST = 5;
	const at = $derived(Math.max(0, stops.findIndex(({ state }) => state === 'now')));
	const over = $derived(stops.filter(({ state }) => state === 'done' || state === 'claimed').length);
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

<a {href} aria-label="Path: {title}{over ? `, ${over} of ${stops.length}` : ''}">
<div class="piece">
	<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
		<!-- In one piece, as there would be seams. -->
		<path d="{lines[0]?.from}{lines.map(({ to }) => to).join('')}" />
		{#each lines as line, index (index)}
			{#if isWalked[from + index]}<path class={['walked', { last: from + index === at }]} d="{line.from}{line.to}" />{/if}
		{/each}
	</svg>
	{#each shown as { id, state, isReview }, index (id)}
		<span class={['mark', state]} style:left="{points[index]?.x}%" style:top="{points[index]?.y}%">
			{#if state === 'now'}
				{@render children()}
			{:else if state}
				<Icon name={state === 'skipped' ? 'skip' : 'check'} />
				<span class="visually-hidden">{STATE_NAMES[state]}</span>
			{:else if isReview}
				<Icon name="flag" />
			{:else}
				{from + index + 1}
			{/if}
		</span>
	{/each}
</div>
<p><strong>Path</strong><span>{title}{over ? `, ${over} of ${stops.length}` : ''}</span><Icon name="next" /></p>
</a>

<style>
	a {
		display: block;
		color: var(--muted);
		text-decoration: none;
	}

	.piece {
		position: relative;
		height: 6.2rem;
		overflow: hidden;
	}

	p {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 0.5rem;
		padding-inline: clamp(1.1rem, 4vw, 1.75rem);
		font-weight: 500;
		line-height: 1.4;
	}

	strong {
		color: var(--text);
		font-weight: 650;
	}

	a:hover strong {
		text-decoration: underline;
	}

	.piece > svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}

	path {
		fill: none;
		stroke: var(--ahead);
		/* Very large text must not make it wider than it is long. */
		stroke-width: min(2.1rem, 11.5vw);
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
		width: min(2.1rem, 11.5vw);
		height: min(2.1rem, 11.5vw);
		border-radius: 50%;
		font: 700 min(1.05rem, 6vw) / 1 var(--display);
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
		width: min(3.4rem, 18.5vw);
		height: auto;
		margin-top: -0.2rem;
		border-radius: 0;
	}

	.now > :global(svg) {
		stroke-width: 0;
		filter: drop-shadow(0 0 0.2rem var(--ground));
	}

	/* On the smallest phones there has to be room for what is below it. */
	@media (max-height: 40rem) {
		.piece {
			height: 5.2rem;
		}

		p {
			margin-top: -0.35rem;
		}
	}
</style>
