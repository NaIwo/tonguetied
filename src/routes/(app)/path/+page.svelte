<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import CanDos from '#lib/components/CanDos.svelte';
	import Face from '#lib/components/Face.svelte';
	import Form from '#lib/components/Form.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import Page from '#lib/components/Page.svelte';
	import Road from '#lib/components/Road.svelte';
	import Traces from '#lib/components/Traces.svelte';
	import Steps from '#lib/components/Steps.svelte';
	import { scrollGently } from '#lib/in-view.ts';
	import { CHECKPOINTS, LEVEL_NAMES, LEVELS } from '#lib/levels.ts';
	import { isOver, STATE_NAMES } from '#lib/road.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const asked = $derived(page.url.searchParams);
	/** Only as it was at first, so that what they have just marked stays open, with the way back. */
	const first = $derived((data.level, untrack(() => data.current)));
	const open = $derived(asked.get('stop') ?? (asked.has('chapter') ? null : first));
	const chapterOf = (stop: string | null) =>
		data.chapters.findIndex(({ stops }) => stops.some(({ id }) => id === stop)) + 1;
	/** Counted from 1, and 0 for none. */
	const openChapter = $derived(open ? chapterOf(open) : Number(asked.get('chapter')));
	/** What is open on the page stays so after a form, without JavaScript too. */
	const here = $derived(`?level=${data.level}&${open ? `stop=${open}` : `chapter=${openChapter}`}`);
	const hrefTo = (stop: string | null) =>
		`/path?level=${data.level}&${stop ? `stop=${stop}#${stop}` : `chapter=${openChapter}`}`;

	const at = $derived(LEVELS.indexOf(data.level));
	const { of, over, skipped } = $derived(data.levels[at]!);
	const following = $derived(LEVELS[at + 1]);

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
		const inside = now?.closest('li')?.querySelector('section') ?? now;
		if (!now || !inside || inside.getBoundingClientRect().bottom <= innerHeight) return;
		// From the name of the chapter on, unless what to press would be too far below it.
		const chapter = now.closest('section')?.previousElementSibling;
		const press = (inside.querySelector('.button') ?? inside).getBoundingClientRect().bottom + 90;
		const fits = chapter && press - chapter.getBoundingClientRect().top < innerHeight;
		(fits ? chapter : now).scrollIntoView();
	});
</script>

<svelte:head>
	<title>Path – Tonguetied</title>
</svelte:head>

{#snippet about(name: string, all: string[])}
	{#if all.length}
		<div>
			<dt>{name}</dt>
			{#each all as one (one)}<dd>{one}</dd>{/each}
		</div>
	{/if}
{/snippet}

{#snippet stop(id: string)}
	{const { title, goal, state, can, steps, openLesson, traces, isReview, reviews, words, grammar, sounds } = $derived(
		data.chapters.flatMap(({ stops }) => stops).find((one) => one.id === id)!
	)}
	<div class="stop">
		<header>
			<h4>{title}</h4>
			<small>{[isReview && 'Review', state && STATE_NAMES[state]].filter(Boolean).join(', ')}</small>
			<p>{goal}</p>
		</header>
		<div class="todo">
			{#if data.isConnected}
				<Steps
					unit={id}
					{steps}
					{openLesson}
					next={state === 'now' ? data.next : null}
					begun={state === 'now' ? data.begun : null}
				/>
			{:else}
				<p class="muted">
					Claude is not connected.
					{#if data.owner}Only {data.owner} can connect it.{:else}<a href="/settings/claude">Connect</a>{/if}
				</p>
			{/if}
			<section aria-labelledby="then">
				<h5 id="then">What you can do then</h5>
				<CanDos {can} />
			</section>
		</div>
		<div class="more">
			<dl>
				{@render about('Brings together', reviews)}
				{@render about('Words', words.length ? [words.join(', ')] : [])}
				{@render about('Grammar', grammar)}
				{@render about('Sounds', sounds)}
			</dl>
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
								<button class="chip" formaction="{here}&/know">I can do this already</button>
								<button class="chip" formaction="{here}&/skip">Not now</button>
							{/if}
						</div>
					{/snippet}
				</Form>
			{/if}
		</div>
	</div>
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

	<nav aria-label="Levels">
		{#each data.levels as { level, of, over } (level)}
			<a href="/path?level={level}" aria-current={level === data.level ? 'page' : undefined}>
				{level}<span class="visually-hidden">{LEVEL_NAMES[level]}{over === of ? ', reached' : level === data.own ? ', where you are' : ''}</span>
				{#if over === of}<Icon name="check" />{:else if level === data.own}<i></i>{/if}
			</a>
		{/each}
	</nav>

	<section class="level" aria-labelledby="level-title">
		<header>
			<h2 id="level-title">{data.level} <span>{LEVEL_NAMES[data.level]}</span></h2>
			<p>{CHECKPOINTS[data.level]}</p>
			<p class="muted">
				{over || skipped ? `${over} of ${of} topics done` : `${of} topics in ${data.chapters.length} chapters`}{skipped ? `, ${skipped} left out` : ''}
			</p>
		</header>

		<ol class="chapters" role="list">
			{#each data.chapters as { title, goal, stops }, index (title)}
				{const number = $derived(index + 1)}
				{const isOpen = $derived(number === openChapter)}
				{const isDone = $derived(stops.every(({ state }) => isOver(state)))}
				{const passed = $derived(stops.filter(({ state }) => state === 'done' || state === 'claimed').length)}
				<li>
					<a
						class={['chapter', { open: isOpen, done: isDone }]}
						href="/path?level={data.level}&chapter={isOpen ? 0 : number}"
						aria-expanded={isOpen}
						data-sveltekit-replacestate
						data-sveltekit-reset="false"
						onclick={({ currentTarget }) => hold(currentTarget)}
					>
						<span class="mark">
							{#if isDone}
								<Icon name="check" />
							{:else if !isOpen && stops.some(({ state }) => state === 'now')}
								<Face character={data.character} />
							{:else}
								{number}
							{/if}
						</span>
						<h3>{title}</h3>
						<small class="count">{passed ? `${passed} of ${stops.length}` : `${stops.length} topics`}</small>
						<p>{goal}</p>
					</a>
					{#if isOpen}
						<section aria-label={title}>
							<Road {stops} {open} {hrefTo} character={data.character} onopen={hold} children={stop} />
							{#if stops.some(({ state }) => state !== 'done')}
								<Form action="?level={data.level}&chapter={number}&/{isDone ? 'undoAll' : 'knowAll'}">
									{#snippet children()}
										<input type="hidden" name="unit" value={stops[0]?.id} />
										<button class="chip">{isDone ? 'Undo' : 'I can do all of this already'}</button>
									{/snippet}
								</Form>
							{/if}
						</section>
					{/if}
				</li>
			{/each}
		</ol>

		{#if data.nextLevel}
			<section class="panel following" id="now" aria-label={data.nextLevel}>
				<strong>{data.nextLevel}</strong>
				<p>{CHECKPOINTS[data.nextLevel]}</p>
				<Form action="?/next">
					{#snippet children()}
						<button class="button" name="level" value={data.nextLevel}>Go on to {data.nextLevel}</button>
					{/snippet}
				</Form>
			</section>
		{:else if following}
			<a class="following" href="/path?level={following}">
				<strong>{following}</strong>
				<p>{CHECKPOINTS[following]}</p>
				<Icon name="next" />
			</a>
		{/if}
	</section>
</Page>

<style>
	.off {
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		font-weight: 600;
	}

	/* All six fit next to each other on the smallest phone. */
	nav {
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		gap: clamp(0.25rem, 1.5vw, 0.6rem);
	}

	nav a {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 3.1rem;
		border-radius: var(--bubble);
		background: var(--surface);
		color: var(--muted);
		font: 700 min(1.2rem, 6vw) / 1 var(--display);
		text-decoration: none;
	}

	nav a:hover {
		background: var(--raised);
		color: var(--text);
	}

	nav [aria-current] {
		background: var(--text);
		color: var(--ground);
	}

	nav :global(svg) {
		position: absolute;
		inset: auto 0.45rem 0.4rem auto;
		width: 0.8rem;
		height: 0.8rem;
		stroke-width: 4;
	}

	nav i {
		position: absolute;
		bottom: 0.5rem;
		width: 0.35rem;
		height: 0.35rem;
		border-radius: 50%;
		background: currentcolor;
	}

	.level,
	.level > header {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
	}

	.level {
		gap: 1.4rem;
	}

	.level > header {
		gap: 0.4rem;
		max-width: 40rem;
		line-height: 1.45;
		text-wrap: pretty;
	}

	h2 span {
		color: var(--muted);
		font-weight: 500;
	}

	.chapters {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.7rem;
	}

	.chapter {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.15rem clamp(0.8rem, 3vw, 1.4rem);
		padding: clamp(0.9rem, 3.5vw, 1.3rem);
		border-radius: var(--bubble-large);
		background: var(--surface);
		text-decoration: none;
		overflow-wrap: anywhere;
		scroll-margin-top: 1rem;
	}

	.chapter:hover {
		background: var(--raised);
	}

	.mark {
		display: grid;
		grid-row: 1 / 3;
		align-self: start;
		place-items: center;
		width: min(3.1rem, 16vw);
		height: min(3.1rem, 16vw);
		border-radius: var(--bubble);
		background: var(--ahead);
		font: 700 min(1.5rem, 8vw) / 1 var(--display);
	}

	.mark:has(:global(.face)) {
		background: none;
	}

	.done .mark {
		background: var(--text);
		color: var(--ground);
	}

	.done .mark :global(svg) {
		stroke-width: 3;
	}

	h3 {
		font-size: 1.35rem;
	}

	.chapter p,
	.count {
		color: var(--muted);
	}

	.chapter p {
		grid-column: 2 / -1;
		font-weight: 450;
		line-height: 1.4;
		text-wrap: pretty;
	}

	.count {
		align-self: baseline;
		font-weight: 600;
		white-space: nowrap;
	}

	.chapter + section {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		justify-items: start;
		gap: 1.1rem;
		padding-block: 0.9rem 1.4rem;
	}

	.stop header {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 0 1rem;
	}

	h4 {
		margin: 0;
		font: 700 1.5rem / 1.2 var(--display);
	}

	.stop header p {
		flex-basis: 100%;
		color: var(--muted);
		font-weight: 500;
		line-height: 1.4;
	}

	.stop header small {
		color: var(--text);
		font-weight: 650;
	}

	.stop,
	.todo,
	.more,
	dl {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 1.1rem;
	}

	h5,
	dt {
		color: var(--muted);
		font: 600 0.95rem / 1.55 var(--body);
	}

	h5 {
		margin: 0 0 0.35rem;
	}

	dd {
		margin: 0.2rem 0 0;
		line-height: 1.4;
		overflow-wrap: anywhere;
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
	.following {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.9rem clamp(1rem, 4vw, 2rem);
		padding: clamp(1.1rem, 4vw, 1.75rem);
		border: 2px solid var(--line);
		border-radius: var(--bubble-large);
		background: var(--ground);
		line-height: 1.45;
		text-decoration: none;
		overflow-wrap: anywhere;
		scroll-margin-block: 45svh 8rem;
	}

	a.following:hover {
		border-color: var(--text);
	}

	.following strong {
		font: 800 min(12vw, 3.5rem) / 0.9 var(--display);
		letter-spacing: -0.05em;
	}

	.following p {
		font-weight: 500;
	}

	.following > :global(form) {
		grid-column: 1 / -1;
	}
</style>
