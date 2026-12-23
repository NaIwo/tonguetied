<script lang="ts">
	// What was done on each of the last days, or in each week since the beginning: a row for every way of
	// learning. Each has a scale of its own, as a message and a flashcard are not the same amount, with the
	// most there was beside it. A day without anything is just empty.
	import type { IconName } from '#lib/icons.ts';
	import Icon from '#lib/components/Icon.svelte';
	import type { Doing } from '#lib/server/progress.ts';

	type Props = {
		/** The first day of each bar, in UTC. */
		starts: Date[];
		/** How many days are in a bar. */
		step: number;
		doings: { doing: Doing; days: number[]; total: number; extra: number }[];
		/** Whether there is more than the last weeks, and whether that is here. */
		hasMore: boolean;
		isAll: boolean;
	};
	let { starts, step, doings, hasMore, isAll }: Props = $props();

	const NAMES: Record<Doing, { name: string; href: string; icon: IconName; one: string; many: string }> = {
		lesson: { name: 'Lessons', href: '/lessons', icon: 'lessons', one: 'message', many: 'messages' },
		practice: { name: 'Practice', href: '/practice', icon: 'practice', one: 'exercise', many: 'exercises' },
		listening: { name: 'Listening', href: '/listening', icon: 'listening', one: 'question', many: 'questions' },
		reading: { name: 'Reading', href: '/reading', icon: 'reading', one: 'text read', many: 'texts read' },
		words: { name: 'Words', href: '/words', icon: 'words', one: 'answer', many: 'answers' }
	};
	const say = (doing: Doing, times: number) =>
		`${times} ${times === 1 ? NAMES[doing].one : NAMES[doing].many}`;
	const MINUTE = 60_000;
	const DAY = 24 * 60 * MINUTE;
	/** What else is known about it. */
	const more = (doing: Doing, extra: number, total: number) =>
		doing === 'lesson' && extra
			? `${extra} said aloud`
			: doing === 'words' && extra >= MINUTE
				? `${Math.round(extra / MINUTE)} min`
				: doing === 'practice' || doing === 'listening'
					? `${Math.round((extra / total) * 100)}% right`
					: '';

	const done = $derived(doings.filter(({ total }) => total));
	const inUtc = { day: 'numeric', month: 'short', timeZone: 'UTC' } as const;
	const dayName = new Intl.DateTimeFormat('en', { ...inUtc, weekday: 'short' });
	const shortName = new Intl.DateTimeFormat('en', inUtc);
	const dateName = $derived(isAll ? new Intl.DateTimeFormat('en', { ...inUtc, year: 'numeric' }) : shortName);
	const nameOf = (index: number) => {
		const from = starts[index] ?? new Date();
		if (step > 1) return shortName.formatRange(from, new Date(from.getTime() + (step - 1) * DAY));
		return index === starts.length - 1 ? 'Today' : dayName.format(from);
	};
	const didOn = (index: number) =>
		done.flatMap(({ doing, days }) => (days[index] ? say(doing, days[index]) : []));
	/** The latest first. */
	const list = $derived(
		starts
			.map((_, index) => ({ index, did: didOn(index) }))
			.filter(({ did }) => did.length)
			.reverse()
	);

	/** The day that is pointed at. */
	let at = $state<number | null>(null);
	function point({ clientX, currentTarget }: PointerEvent & { currentTarget: HTMLElement }) {
		const plot = currentTarget.querySelector('.bars')?.getBoundingClientRect();
		if (!plot) return;
		const index = Math.floor(((clientX - plot.left) / plot.width) * starts.length);
		at = index >= 0 && index < starts.length ? index : null;
	}
</script>

<div class="head">
	<h2>{isAll ? 'Since the beginning' : `Last ${starts.length} days`}</h2>
	{#if hasMore}
		<a class="chip" href={isAll ? '/progress' : '/progress?since=start'} data-sveltekit-noscroll>
			{isAll ? 'Last weeks' : 'All'}
		</a>
	{/if}
	<p class="muted" aria-hidden="true">
		{#if at !== null}<strong>{nameOf(at)}</strong> {didOn(at).join(', ') || '–'}{/if}
	</p>
</div>

<!-- What a finger has pointed at stays. For the mouse and the finger only: all of it is in the list below too. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="chart" onpointermove={point} onpointerdown={point} 
	onpointerleave={({ pointerType }) => pointerType === 'mouse' && (at = null)}
>
	<ul>
		{#each done as { doing, days: times, total, extra } (doing)}
			{const { name, href, icon } = $derived(NAMES[doing])}
			{const most = $derived(Math.max(...times))}
			<li>
				<a {href}>
					<Icon name={icon} />
					<span class="name">{name}</span>
					<small>{say(doing, total)}{#if more(doing, extra, total)}<span>{more(doing, extra, total)}</span>{/if}</small>
				</a>
				<div class="plot" aria-hidden="true">
				<div class="bars">
					{#each times as some, index (index)}
						<i class={{ some, aside: at !== null && at !== index }} style:height="{(some / most) * 100}%"></i>
					{/each}
				</div>
				<small>{most}</small>
				</div>
			</li>
		{/each}
	</ul>
	<p class="axis muted" aria-hidden="true">
		<span>{dateName.format(starts[0])}</span><span>Today</span>
	</p>
</div>

<details>
	<summary class="link">{step > 1 ? 'In numbers' : 'Day by day'}</summary>
	<dl>
		{#each list as { index, did } (index)}
			<div>
				<dt>{nameOf(index)}</dt>
				<dd>{did.join(', ')}</dd>
			</div>
		{/each}
	</dl>
</details>

<style>
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 0 1rem;
	}

	/* The room for it is always there, so that nothing moves. */
	.head p {
		flex-basis: 100%;
		min-height: 1.5em;
		font-size: 0.95rem;
	}

	.head strong {
		color: var(--text);
	}

	.chart {
		--scale: 2.3rem;

		touch-action: pan-y;
	}

	ul {
		display: grid;
		gap: 0.9rem;
	}

	a {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 0.6rem;
		min-height: 2.75rem;
		text-decoration: none;
	}

	a > :global(svg) {
		color: var(--muted);
	}

	/* Below the name, if there is no room beside it. */
	a small {
		margin-inline-start: auto;
	}

	a:hover .name {
		text-decoration: underline;
	}

	small > span::before {
		margin-inline: 0.4em;
		content: '·';
	}

	/* The most there was, where the highest bar ends. */
	.plot {
		display: grid;
		grid-template-columns: minmax(0, 1fr) var(--scale);
		align-items: start;
	}

	.plot small {
		padding-inline-start: 0.4rem;
		font-size: 0.85rem;
		font-variant-numeric: tabular-nums;
		line-height: 1;
	}

	.bars {
		display: flex;
		align-items: flex-end;
		height: 2.6rem;
		border-block: 1px solid var(--separator);
	}

	/* A gap between them, and no wider than it takes to see it. */
	i {
		display: grid;
		flex: 1;
		justify-items: center;
		transition: opacity 0.12s;
	}

	i::before {
		width: min(100% - 2px, 0.9rem);
		border-radius: 0.2rem 0.2rem 0 0;
		background: var(--text);
		content: '';
	}

	/* One of many is still something. */
	.some {
		min-height: 3px;
	}

	.aside {
		opacity: 0.35;
	}

	.axis {
		display: flex;
		justify-content: space-between;
		margin: 0.4rem var(--scale) 0 0;
		font-size: 0.95rem;
	}

	dl {
		display: grid;
		margin: 0.3rem 0 0;
	}

	dl div {
		display: grid;
		grid-template-columns: 6.6rem minmax(0, 1fr);
		gap: 0.75rem;
		padding-block: 0.55rem;
		border-top: 1px solid var(--separator);
		line-height: 1.4;
	}

	dt {
		font-weight: 600;
	}

	dd {
		margin: 0;
		color: var(--muted);
	}

	/* The names on the left, so that the days are below each other. */
	@media (min-width: 40rem) {
		li {
			display: grid;
			grid-template-columns: 15rem minmax(0, 1fr);
			align-items: end;
			gap: 1.25rem;
		}

		a {
			display: grid;
			grid-template-columns: auto minmax(0, 1fr);
			gap: 0 0.7rem;
			line-height: 1.35;
		}

		a small {
			grid-column: 2;
			margin: 0;
		}

		.axis {
			margin-inline-start: 16.25rem;
		}
	}
</style>
