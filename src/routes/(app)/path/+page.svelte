<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import CanDos from '#lib/components/CanDos.svelte';
	import Form from '#lib/components/Form.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import Page from '#lib/components/Page.svelte';
	import Road from '#lib/components/Road.svelte';
	import Traces from '#lib/components/Traces.svelte';
	import Ways from '#lib/components/Ways.svelte';
	import { scrollGently } from '#lib/in-view.ts';
	import { LEVEL_NAMES, LEVELS } from '#lib/levels.ts';
	import { CHECKPOINTS } from '#lib/path.ts';
	import { isOver, STATE_NAMES } from '#lib/road.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	/** Only as it was at first, so that what they have just marked stays open, with the way back. */
	const first = $derived((data.level, untrack(() => data.current)));
	const open = $derived(page.url.searchParams.get('stop') ?? first);
	/** The level and the stop on the page stay the same after a form, without JavaScript too. */
	const hrefTo = (stop: string | null) =>
		`/path?level=${data.level}&stop=${stop ?? ''}${stop ? `#${stop}` : ''}`;

	const at = $derived(LEVELS.indexOf(data.level));
	const isReached = $derived(data.levels[at]?.over === data.stops.length);
	const count = ({ over, of, skipped }: (typeof data.levels)[number]) =>
		`${over} of ${of}${skipped ? `, ${skipped} skipped` : ''}`;

	/** What they have tapped stays under the thumb, although something above it has closed. */
	let tapped: { stop: HTMLElement; top: number } | null = null;
	const hold = (stop: HTMLElement) => (tapped = { stop, top: stop.getBoundingClientRect().top });
	afterNavigate(async ({ type, from, to }) => {
		await tick();
		if (tapped) {
			const { stop, top } = tapped;
			tapped = null;
			scrollBy(0, stop.getBoundingClientRect().top - top);
			const panel = stop.parentElement?.querySelector('section')?.getBoundingClientRect();
			if (!panel) return;
			const below = panel.bottom + 90 - innerHeight;
			if (below > 0) scrollGently(Math.min(below, stop.getBoundingClientRect().top - 12));
			return;
		}
		const isNew = type !== 'popstate' && from?.url.pathname !== to?.url.pathname;
		if (!isNew || to?.url.hash || scrollY) return;
		const now = document.getElementById('now');
		const end = now?.closest('li')?.querySelector('section') ?? now;
		if (now && end && end.getBoundingClientRect().bottom > innerHeight) now.scrollIntoView();
	});
</script>

<svelte:head>
	<title>Path – Tonguetied</title>
</svelte:head>

{#snippet level(index: number)}
	{const { level, of, over, skipped } = $derived(data.levels[index]!)}
	<li class={{ passed: over === of }}>
		<a href="/path?level={level}">
			<strong>{level}</strong>
			<span>
				{LEVEL_NAMES[level]}
				<small>{CHECKPOINTS[level]}</small>
			</span>
			<small class="count">{over || skipped ? count(data.levels[index]!) : of}<span class="visually-hidden"> stops</span></small>
		</a>
	</li>
{/snippet}

<Page title="Path">
	{#snippet actions()}
		{#if data.isFollowed}
			<Menu>
				<Form action="?level={data.level}&/follow">
					{#snippet children()}
						<button class="item" name="follow" value="off">Turn the path off</button>
					{/snippet}
				</Form>
				<a class="item" href="/settings/start-over">Start over</a>
			</Menu>
		{/if}
	{/snippet}

	{#if !data.isFollowed}
		<section class="panel off">
			<p>The path is off.</p>
			<Form action="?level={data.level}&/follow">
				{#snippet children()}
					<button class="button" name="follow" value="on" data-next>Follow it</button>
				{/snippet}
			</Form>
		</section>
	{/if}

	{#if at}
		<ol class="levels" aria-label="Levels before">
			{#each LEVELS.slice(0, at) as name, index (name)}{@render level(index)}{/each}
		</ol>
	{/if}

	<section class="level" aria-labelledby="level-title">
		<header>
			<h2 id="level-title">{data.level} <span>{LEVEL_NAMES[data.level]}</span></h2>
			<p class="muted">{count(data.levels[at]!)}<span class="visually-hidden"> stops</span></p>
		</header>

		<Road stops={data.stops} {open} {hrefTo} character={data.character} onopen={hold}>
			{#snippet children(id)}
				{const stop = $derived(data.stops.find((one) => one.id === id)!)}
				{const { state, can, traces } = $derived(stop)}
				{const here = $derived(`?level=${data.level}&stop=${id}`)}
				<div class="stop">
					<header>
						<h3>{stop.title}</h3>
						{#if state}<small>{STATE_NAMES[state]}</small>{/if}
					</header>
					<div class="todo">
						<CanDos {can} />
						{#if data.isConnected}
							<Ways
								unit={id}
								next={state === 'now' ? data.next : null}
								begun={state === 'now' ? data.begun : null}
							/>
						{:else}
							<p class="muted">
								Claude is not connected.
								{#if data.owner}Only {data.owner} can connect it.{:else}<a href="/settings/claude">Connect</a>{/if}
							</p>
						{/if}
					</div>
					<div class="more">
						{#if traces.length}
							<section aria-label="Done here"><Traces {traces} lang={data.learning} /></section>
						{/if}
						{#if state !== 'done'}
							<Form>
								{#snippet children()}
									<input type="hidden" name="unit" value={id} />
									<div class="buttons">
										{#if isOver(state)}
											<button class="chip" formaction="{here}&/undo" data-next>Undo</button>
										{/if}
										{#if state !== 'now'}
											<button class="chip" formaction="?/start">Go on from here</button>
										{/if}
										{#if !isOver(state)}
											<button class="chip" formaction="{here}&/know">I know this</button>
											<button class="chip" formaction="{here}&/skip">Skip</button>
										{/if}
									</div>
								{/snippet}
							</Form>
						{/if}
					</div>
				</div>
			{/snippet}
		</Road>

		<section
			class={['checkpoint', { reached: isReached }]}
			id={data.nextLevel ? 'now' : undefined}
			aria-label="By the end of {data.level}"
		>
			<strong>{data.level}</strong>
			<div>
				<p>{CHECKPOINTS[data.level]}</p>
				{#if data.nextLevel}
					<Form action="?/next">
						{#snippet children()}
							<button class="button" name="level" value={data.nextLevel}>Go on to {data.nextLevel}</button>
						{/snippet}
					</Form>
				{/if}
			</div>
			{#if isReached}<Icon name="check" /><span class="visually-hidden">Reached</span>{/if}
		</section>
	</section>

	{#if at + 1 < LEVELS.length}
		<ol class="levels after" aria-label="Levels after">
			{#each LEVELS.slice(at + 1) as name, index (name)}{@render level(at + 1 + index)}{/each}
		</ol>
	{/if}
</Page>

<style>
	.off {
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		font-weight: 600;
	}

	.level > header,
	.stop header {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 0 1rem;
	}

	.level > header {
		margin-bottom: 0.6rem;
	}

	h2 span {
		color: var(--muted);
		font-weight: 500;
	}

	h3 {
		font-size: 1.5rem;
	}

	.stop header small {
		color: var(--text);
		font-weight: 650;
	}

	.stop,
	.todo,
	.more {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 1.1rem;
	}

	@media (min-width: 64rem) {
		.stop {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 1.1rem 2.5rem;
		}

		.stop header {
			grid-column: 1 / -1;
		}
	}

	.stop .buttons {
		gap: 0.5rem;
	}

	/* Where the road leads. */
	.checkpoint {
		position: relative;
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.6rem clamp(1rem, 4vw, 2rem);
		padding: clamp(1.1rem, 4vw, 1.75rem);
		border: 2px solid var(--line);
		border-radius: var(--bubble-large);
		background: var(--ground);
		scroll-margin-block: 45svh 8rem;
	}

	.checkpoint strong {
		font: 800 min(16vw, 5rem) / 0.9 var(--display);
		letter-spacing: -0.05em;
	}

	.checkpoint p {
		overflow-wrap: anywhere;
		line-height: 1.45;
		text-wrap: pretty;
	}

	.checkpoint div {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		justify-items: start;
		gap: 0.9rem;
	}

	.reached {
		border-color: var(--text);
		background: var(--text);
		color: var(--ground);
	}

	.reached :focus-visible {
		outline-color: var(--ground);
	}

	.reached > :global(svg) {
		width: 2rem;
		height: 2rem;
	}

	.levels a {
		position: relative;
		display: grid;
		grid-template-columns: min(4.4rem, 25vw) minmax(0, 1fr) auto;
		align-items: center;
		gap: 1rem;
		padding-block: 0.7rem;
		font-weight: 600;
		line-height: 1.35;
		text-decoration: none;
		overflow-wrap: anywhere;
	}

	.levels strong {
		display: grid;
		place-items: center;
		height: 3.1rem;
		border: 2px solid var(--line);
		border-radius: var(--bubble);
		background: var(--ground);
		font: 700 1.3rem / 1 var(--display);
	}

	.levels a:hover strong {
		border-color: var(--text);
	}

	.passed strong {
		border-color: var(--text);
		background: var(--text);
		color: var(--ground);
	}

	.levels small {
		display: block;
		font-size: 0.95rem;
		line-height: 1.4;
	}

	/* The road goes on, below the checkpoint. */
	.after {
		margin-top: -1.5rem;
	}

	.after li {
		position: relative;
	}

	.after li::before {
		position: absolute;
		inset: 0 auto 0 1.05rem;
		width: 2.25rem;
		background: var(--ahead);
		content: '';
	}

	.after li:last-child::before {
		bottom: 50%;
	}

	.after li:first-child a {
		padding-top: 1.8rem;
	}

	/* One look ahead is enough there. */
	@media (max-width: 47.99rem) {
		.after li:not(:first-child) span > small {
			display: none;
		}
	}
</style>
