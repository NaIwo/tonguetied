<script lang="ts">
	// The road through a level: a ribbon that winds down the page, light as far as they have come. A stop
	// is a link that opens it below its row, and there the road runs on beside what is open.
	import type { Snippet } from 'svelte';
	import { restOf, STATE_NAMES, placeOf, walked, type StopState } from '#lib/road.ts';
	import type { TeacherStyle } from '#lib/teacher-styles.ts';
	import Face from './Face.svelte';
	import Icon from './Icon.svelte';

	type Stop = { id: string; title: string; state: StopState };
	type Props = {
		stops: Stop[];
		/** The one that is open. */
		open: string | null;
		/** The address with this one open, or with none. */
		hrefTo: (id: string | null) => string;
		character: TeacherStyle;
		onopen?: (stop: HTMLElement) => void;
		/** What is in a stop. */
		children: Snippet<[id: string]>;
	};
	let { stops, open, hrefTo, character, onopen, children }: Props = $props();

	/** How many stops are next to each other: on a phone, and where there is more room. */
	const LAYOUTS = [2, 4] as const;
	const isWalked = $derived(walked(stops.map(({ state }) => state)));

	/**
	 * Where it is in each of the layouts; the style sheet picks one. Next to a turn, its half of the road
	 * ends where that begins, and what is open leaves room for the road on that side only.
	 */
	const styleOf = (index: number) =>
		LAYOUTS.map((columns) => {
			const { row, column, isBack, turns } = placeOf(index, columns);
			const [cut, none] = ['var(--cut)', '0%'];
			// Where the one half meets the other, from the left and from the right.
			const [left, right] = ['calc(50% - var(--back))', 'calc(50% + var(--back))'];
			const begins = index > 0 && index % columns === 0 ? cut : none;
			const ends = turns ? cut : none;
			const places = {
				row: 2 * row + 1,
				column: column + 1,
				in: isBack ? `0 ${begins} auto ${left}` : `0 ${right} auto ${begins}`,
				out: isBack ? `0 ${right} auto ${ends}` : `0 ${ends} auto ${left}`,
				open: isBack ? 'var(--beside) var(--wide)' : 'var(--wide) var(--beside)',
				tail: `calc((100% - var(--thick) + var(--beside)) * ${(column + 0.5) / columns} ${isBack ? '- var(--beside)' : '+ var(--thick)'})`
			};
			return Object.entries(places)
				.map(([name, value]) => `--${name}-${columns}:${value}`)
				.join(';');
		}).join(';');
	const rests = $derived(
		LAYOUTS.flatMap((columns) => {
			const rest = restOf(stops.length, columns);
			return rest ? [{ columns, ...rest }] : [];
		})
	);
</script>

<ol class="road" role="list">
	{#each stops as { id, title, state }, index (id)}
		{const isOpen = $derived(id === open)}
		<li role="listitem" style={styleOf(index)}>
			<a
				class={['stop', state, { open: isOpen, first: !index }]}
				href={hrefTo(isOpen ? null : id)}
				id={state === 'now' ? 'now' : undefined}
				aria-expanded={isOpen}
				aria-current={state === 'now' ? 'step' : undefined}
				data-sveltekit-replacestate
				data-sveltekit-reset="false"
				onclick={({ currentTarget }) => onopen?.(currentTarget)}
			>
				<i class={['in', { walked: isWalked[index] }]}></i>
				<i class={['out', { walked: isWalked[index + 1] }]}></i>
				<span class="mark">
					{#if state === 'now'}
						<Face {character} />
					{:else if state === 'done' || state === 'claimed'}
						<Icon name="check" />
					{:else if state === 'skipped'}
						<Icon name="skip" />
					{:else}
						{index + 1}
					{/if}
				</span>
				<span class="title">{title}<span class="visually-hidden">{state ? `, ${STATE_NAMES[state]}` : ''}</span></span>
			</a>
			{#each LAYOUTS as columns (columns)}
				{const place = $derived(placeOf(index, columns))}
				{const isLast = $derived(index === stops.length - 1)}
				{#if place.turns || isLast}
					<i
						class={['turn', `for-${columns}`, { back: place.isBack, last: isLast, walked: isWalked[index + 1] }]}
						style:grid-row="{2 * place.row + 1} / span 2"
					></i>
				{/if}
			{/each}
			{#if isOpen}
				<section class="panel" {id} aria-label={title}>{@render children(id)}</section>
			{/if}
		</li>
	{/each}
	{#each rests as { columns, row, from, to } (columns)}
		<li
			class={['rest', `for-${columns}`, { back: !from, walked: isWalked.at(-1) }]}
			style:grid-area="{2 * row + 1} / {from + 1} / auto / {to + 1}"
			aria-hidden="true"
		></li>
	{/each}
</ol>

<style>
	.road {
		/* How thick it is, how far it is below the top of its row, and how wide it turns. Very large text
		   must not leave too little room for the names. */
		--thick: min(2.25rem, 11.5vw);
		--above: 1.1rem;
		--turn: min(3.6rem, 18.4vw);
		--cut: calc(var(--turn) - var(--thick));
		/* Around what is open: beside the road, and where there is none. */
		--beside: 0rem;
		--wide: calc(-1 * var(--thick));
		--back: 0rem;

		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		padding-inline: var(--thick);
	}

	/* The stop, the road and what is open are each on their own in the grid. */
	li:has(> .stop) {
		display: contents;
	}

	/* The light ends behind the teacher, where the tail of the bubble is. */
	li:has(> .now) {
		--back: min(1.45rem, 7.4vw);
	}

	i {
		background: var(--ahead);
	}

	.stop {
		position: relative;
		z-index: 1;
		display: flex;
		flex-direction: column;
		grid-area: var(--row-2) / var(--column-2);
		align-items: center;
		gap: 0.55rem;
		min-height: 6.6rem;
		padding: var(--above) 0.35rem 0.9rem;
		color: var(--muted);
		font: 600 min(0.975rem, 6.5vw) / 1.25 var(--body);
		text-align: center;
		text-decoration: none;
		overflow-wrap: anywhere;
		scroll-margin-top: 25svh;
	}

	.stop:focus-visible {
		z-index: 3;
		outline-offset: -3px;
		border-radius: 0.6rem;
	}

	.in,
	.out {
		position: absolute;
		z-index: -1;
		inset: var(--in-2);
		height: var(--thick);
		margin-top: var(--above);
	}

	.out {
		inset: var(--out-2);
	}

	/* It begins here. */
	.first .in {
		inset: 0 50% auto calc(50% - 1.25 * var(--thick));
		border-radius: 1.1rem 0 0 0.3rem;
	}

	.walked {
		background: var(--text);
	}

	.mark {
		display: grid;
		flex: none;
		place-items: center;
		width: var(--thick);
		height: var(--thick);
		border-radius: 50%;
		font: 700 min(1.05rem, 6.5vw) / 1 var(--display);
		font-variant-numeric: tabular-nums;
	}

	.mark :global(svg) {
		stroke-width: 3;
	}

	:is(.done, .claimed, .skipped) {
		color: var(--text);
	}

	:is(.done, .claimed, .skipped) .mark {
		background: var(--text);
		color: var(--ground);
	}

	.now {
		color: var(--text);
		font-weight: 700;
	}

	.now .mark {
		width: min(3.5rem, 18vw);
		height: auto;
		margin-block: -0.75rem -0.55rem;
		border-radius: 0;
	}

	.now .mark :global(svg) {
		stroke-width: 0;
		/* So that it stands on the road and not in it. */
		filter: drop-shadow(0 0 0.2rem var(--ground));
	}

	.open {
		color: var(--text);
	}

	.open:not(.now) .mark {
		box-shadow:
			0 0 0 0.25rem var(--ground),
			0 0 0 0.4rem var(--text);
	}

	@media (hover: hover) {
		.stop:hover {
			color: var(--text);
		}

		.stop:hover .title {
			text-decoration: underline;
			text-decoration-thickness: 2px;
			text-underline-offset: 0.25em;
		}
	}

	/* From the end of a row to the beginning of the next one, however much is between them. */
	.turn {
		position: relative;
		grid-column: 1 / -1;
		justify-self: end;
		width: var(--turn);
		margin: var(--above) calc(-1 * var(--thick)) calc(-1 * (var(--above) + var(--thick))) 0;
		border: solid var(--ahead);
		border-width: var(--thick) var(--thick) var(--thick) 0;
		border-radius: 0 var(--turn) var(--turn) 0;
		background: none;
		pointer-events: none;
	}

	.turn.back {
		justify-self: start;
		margin-inline: calc(-1 * var(--thick)) 0;
		border-width: var(--thick) 0 var(--thick) var(--thick);
		border-radius: var(--turn) 0 0 var(--turn);
	}

	.turn.walked {
		border-color: var(--text);
	}

	.rest {
		height: var(--thick);
		margin: var(--above) var(--cut) 0 0;
		background: var(--ahead);
	}

	.rest.back {
		margin-inline: var(--cut) 0;
	}

	.rest.walked {
		background: var(--text);
	}

	/* Down to what is below the road, and under it. */
	.turn.last {
		margin-bottom: -2.5rem;
		border-bottom-width: 0;
		border-end-end-radius: 0;
		border-end-start-radius: 0;
	}

	.for-4 {
		display: none;
	}

	/* It says something about its stop, so it has a tail that points there. */
	.panel {
		--tail: var(--tail-2);

		position: relative;
		z-index: 2;
		grid-row: calc(var(--row-2) + 1);
		grid-column: 1 / -1;
		margin-block: 0.2rem 1.4rem;
		margin-inline: var(--open-2);
		/* Its stop stays in sight above it. */
		scroll-margin-top: 10rem;
		border-radius: var(--bubble-large);
		animation: open 0.25s ease-out;
	}

	.panel::before {
		position: absolute;
		top: -0.6rem;
		left: var(--tail);
		width: 1.3rem;
		height: 1.3rem;
		border-radius: 0.25rem 0 0;
		background: inherit;
		transform: translateX(-50%) rotate(45deg);
		content: '';
	}

	@keyframes open {
		from {
			opacity: 0;
			translate: 0 -0.5rem;
		}
	}

	@media (min-width: 48rem) {
		.road {
			--thick: 2.625rem;
			--above: 1.4rem;
			--turn: 4.6rem;
			--beside: 0.8rem;

			grid-template-columns: repeat(4, minmax(0, 1fr));
		}

		.stop {
			grid-area: var(--row-4) / var(--column-4);
			gap: 0.7rem;
			min-height: 8rem;
			font-size: 1.0625rem;
		}

		.stop:not(.first) .in {
			inset: var(--in-4);
		}

		.out {
			inset: var(--out-4);
		}

		.now .mark {
			width: 4.2rem;
			margin-block: -0.95rem -0.7rem;
		}

		.panel {
			--tail: var(--tail-4);

			grid-row: calc(var(--row-4) + 1);
			margin-inline: var(--open-4);
		}

		.for-4 {
			display: block;
		}

		.for-2 {
			display: none;
		}
	}
</style>
