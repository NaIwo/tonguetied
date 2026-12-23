<script lang="ts">
	// How many words were known over time, from the first day of the chart until now.
	type Props = {
		/** The first day of each part, in UTC. */
		starts: Date[];
		/** At the beginning of each part, and now. */
		counts: number[];
	};
	let { starts, counts }: Props = $props();

	const date = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', timeZone: 'UTC' });
	const first = $derived(counts[0] ?? 0);
	const last = $derived(counts.at(-1) ?? 0);
	const least = $derived(Math.min(...counts));
	const most = $derived(Math.max(...counts));
	/** On a field of 100 by 100, with a little room for the line itself. */
	const line = $derived(
		counts
			.map((count, index) => {
				const x = (index / (counts.length - 1)) * 100;
				return `${x.toFixed(2)} ${(96 - ((count - least) / (most - least)) * 92).toFixed(2)}`;
			})
			.join(' L')
	);
</script>

{#if most > least}
	<figure>
		<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
			<path class="area" d="M0 100 L{line} L100 100Z" />
			<path class="line" d="M{line}" />
		</svg>
		<figcaption>
			<span><b>{first}</b> known on {starts[0] && date.format(starts[0])}</span>
			<span><b>{last}</b> today</span>
		</figcaption>
	</figure>
{/if}

<style>
	figure {
		margin: 0;
	}

	svg {
		display: block;
		width: 100%;
		height: 4.5rem;
	}

	.area {
		fill: var(--raised);
	}

	.line {
		fill: none;
		stroke: var(--text);
		stroke-width: 2.5px;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}

	figcaption {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0 1rem;
		margin-top: 0.4rem;
		color: var(--muted);
		font-size: 0.95rem;
	}

	b {
		color: var(--text);
		font-weight: 650;
	}
</style>
