<script lang="ts">
	// What was done on each of the last days: a row for every way of learning, each with a scale of its
	// own, as a message and a flashcard are not the same amount. A day without anything is just empty.
	import type { IconName } from '#lib/icons.ts';
	import Icon from '#lib/components/Icon.svelte';
	import type { Doing } from '#lib/server/progress.ts';

	type Props = {
		days: Date[];
		doings: { doing: Doing; days: number[]; total: number; extra: number }[];
	};
	let { days, doings }: Props = $props();

	const NAMES: Record<Doing, { name: string; href: string; icon: IconName; one: string; many: string }> = {
		lesson: { name: 'Lessons', href: '/lessons', icon: 'lessons', one: 'message', many: 'messages' },
		practice: { name: 'Practice', href: '/practice', icon: 'practice', one: 'exercise', many: 'exercises' },
		listening: { name: 'Listening', href: '/listening', icon: 'listening', one: 'question', many: 'questions' },
		reading: { name: 'Reading', href: '/reading', icon: 'reading', one: 'text read', many: 'texts read' },
		words: { name: 'Words', href: '/words', icon: 'words', one: 'card', many: 'cards' }
	};
	const say = (doing: Doing, times: number) =>
		`${times} ${times === 1 ? NAMES[doing].one : NAMES[doing].many}`;
	const MINUTE = 60_000;
	/** What else is known about it. */
	const more = (doing: Doing, extra: number) =>
		doing === 'lesson' && extra
			? `${extra} said aloud`
			: doing === 'words' && extra >= MINUTE
				? `${Math.round(extra / MINUTE)} min`
				: '';

	const done = $derived(doings.filter(({ total }) => total));
	const dayName = new Intl.DateTimeFormat('en', { weekday: 'short', day: 'numeric', month: 'short' });
	const shortName = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' });
	/** A day begins at four; at noon it has the same name on a server elsewhere. */
	const noonOf = (index: number) => (days[index]?.getTime() ?? 0) + 8 * 60 * MINUTE;
	const nameOf = (index: number) =>
		index === days.length - 1 ? 'Today' : dayName.format(noonOf(index));
	const didOn = (index: number) =>
		done.flatMap(({ doing, days }) => (days[index] ? say(doing, days[index]) : []));
	/** The latest first. */
	const list = $derived(
		days
			.map((_, index) => ({ index, did: didOn(index) }))
			.filter(({ did }) => did.length)
			.reverse()
	);

	/** The day that is pointed at. */
	let at = $state<number | null>(null);
	function point({ clientX, currentTarget }: PointerEvent & { currentTarget: HTMLElement }) {
		const plot = currentTarget.querySelector('.bars')?.getBoundingClientRect();
		if (!plot) return;
		const index = Math.floor(((clientX - plot.left) / plot.width) * days.length);
		at = index >= 0 && index < days.length ? index : null;
	}
</script>

<div class="head">
	<h2>Last {days.length} days</h2>
	<p class="muted" aria-hidden="true">
		{#if at !== null}<strong>{nameOf(at)}</strong> {didOn(at).join(', ') || '–'}{/if}
	</p>
</div>

<!-- For the mouse and the finger only: all of it is in the list below too. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="chart" onpointermove={point} onpointerdown={point} onpointerleave={() => (at = null)}>
	<ul>
		{#each done as { doing, days: times, total, extra } (doing)}
			{const { name, href, icon } = $derived(NAMES[doing])}
			{const most = $derived(Math.max(...times))}
			<li>
				<a {href}>
					<Icon name={icon} />
					<span class="name">{name}</span>
					<small>{say(doing, total)}{#if more(doing, extra)}<span>{more(doing, extra)}</span>{/if}</small>
				</a>
				<div class="bars" aria-hidden="true">
					{#each times as some, index (index)}
						<i class={{ some, aside: at !== null && at !== index }} style:height="{(some / most) * 100}%"></i>
					{/each}
				</div>
			</li>
		{/each}
	</ul>
	<p class="axis muted" aria-hidden="true">
		<span>{shortName.format(noonOf(0))}</span><span>Today</span>
	</p>
</div>

<details>
	<summary class="link">Day by day</summary>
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
		min-height: 1.5em;
		font-size: 0.95rem;
	}

	.head strong {
		color: var(--text);
	}

	.chart {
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

	.bars {
		display: flex;
		align-items: flex-end;
		height: 2.6rem;
		border-bottom: 1px solid var(--separator);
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
		margin-top: 0.4rem;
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
