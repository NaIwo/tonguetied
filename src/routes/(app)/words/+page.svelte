<script lang="ts">
	import { tick } from 'svelte';
	import { goto } from '$app/navigation';
	import Form from '#lib/components/Form.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import Level from '#lib/components/Level.svelte';
	import Page from '#lib/components/Page.svelte';
	import { FILTERS, GROUPINGS, LEVEL_NAMES, LEVELS_OF_WORDS, PAGE_SIZE } from '#lib/words.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const { query } = $derived(data);
	const toReview = $derived(data.left.new + data.left.learning + data.left.review);
	const filtered = $derived(Boolean(query.search || query.show || query.topic || query.deck));
	const shown = $derived(data.groups.reduce((sum, { words }) => sum + words.length, 0));

	/** The address of this list, with something changed. */
	function addressOf({ show = query.show as string, pages = query.limit / PAGE_SIZE } = {}) {
		const params = new URLSearchParams();
		if (query.search) params.set('q', query.search);
		if (show) params.set('show', show);
		if (query.topic) params.set('topic', query.topic);
		if (query.deck) params.set('deck', query.deck);
		params.set('group', query.group);
		if (pages > 1) params.set('pages', String(pages));
		return `?${params}`;
	}
	const here = $derived(addressOf());
	const level = $derived(LEVELS_OF_WORDS.find((level) => level === query.show));

	let form = $state<HTMLFormElement>();
	let timer: ReturnType<typeof setTimeout>;
	/** Shows the result while typing; without JavaScript there is a button. */
	function apply(wait = 0) {
		clearTimeout(timer);
		timer = setTimeout(() => {
			if (!form) return;
			const params = new URLSearchParams();
			for (const [name, value] of new FormData(form))
				if (typeof value === 'string' && value) params.set(name, value);
			void goto(`/words?${params}`, { replace: true, reset: false });
		}, wait);
	}

	let list = $state<HTMLElement>();
	let ticked = $state(0);
	let paused = $state(0);
	const boxes = () => [...(list?.querySelectorAll<HTMLInputElement>('input[name=word]') ?? [])];
	function count() {
		const chosen = boxes().filter(({ checked }) => checked);
		ticked = chosen.length;
		paused = chosen.filter((box) => box.closest('.off')).length;
	}
	function tickAll(checked: boolean) {
		for (const box of boxes()) box.checked = checked;
		count();
	}
	// The words that were ticked may be gone.
	$effect(() => {
		void data.groups;
		void tick().then(count);
	});
</script>

<svelte:head>
	<title>Words – Tonguetied</title>
</svelte:head>

<JobWatcher job={data.job} url="/words/events?of=completion" />

<Page title="Words">
	{#snippet actions()}
		<div class="top">
			{#if toReview}<a class="button" href="/words/review">Review {toReview}</a>{/if}
			<a class={toReview ? 'link' : 'button'} href="/words/new">New words</a>
			<a class="link" href="/words/anki">Anki</a>
		</div>
	{/snippet}

	{#if !data.all}
		<p class="muted">Pick a topic, bring your cards from Anki, or save words during a lesson.</p>
	{:else}
		{#if data.levels.saved}
			<Form action="{here}&/allCards">
				{#snippet children()}
					<button class="link make">
						Make flashcards of {data.levels.saved} saved {data.levels.saved === 1 ? 'word' : 'words'}
					</button>
				{/snippet}
			</Form>
		{/if}

		<nav class="levels" aria-label="How well you know them">
			{#each LEVELS_OF_WORDS as level (level)}
				{#if data.levels[level]}
					<a
						href="/words{addressOf({ show: query.show === level ? '' : level, pages: 1 })}"
						aria-current={query.show === level ? 'true' : undefined}
					>
						<Level {level} decorative />
						{LEVEL_NAMES[level]}
						<strong>{data.levels[level]}</strong>
					</a>
				{/if}
			{/each}
		</nav>

		<form class="search" role="search" bind:this={form} onsubmit={(event) => {
			event.preventDefault();
			apply();
		}}>
			<label class="wide">
				<span class="visually-hidden">Search</span>
				<input
					type="search"
					name="q"
					value={query.search}
					placeholder="Search"
					autocomplete="off"
					autocapitalize="none"
					spellcheck="false"
					oninput={() => apply(200)}
				/>
			</label>
			<details
				open={Boolean(query.topic || query.deck || (query.show && !level)) ||
					query.group !== 'topic'}
			>
			<summary class="link">Filter</summary>
			<div class="filters">
			<label>
				<span>Show</span>
				<select name="show" value={query.show} onchange={() => apply()}>
					<option value="">All</option>
					{#if level}<option value={level}>{LEVEL_NAMES[level]}</option>{/if}
					{#each Object.entries(FILTERS) as [value, name] (value)}
						<option {value}>{name}</option>
					{/each}
				</select>
			</label>
			{#if data.topics.length > 1}
				<label>
					<span>Topic</span>
					<select name="topic" value={query.topic ?? ''} onchange={() => apply()}>
						<option value="">All</option>
						{#each data.topics as topic (topic)}<option>{topic}</option>{/each}
					</select>
				</label>
			{/if}
			{#if data.decks.length > 1}
				<label>
					<span>Anki deck</span>
					<select name="deck" value={query.deck ?? ''} onchange={() => apply()}>
						<option value="">All</option>
						{#each data.decks as deck (deck)}<option>{deck}</option>{/each}
					</select>
				</label>
			{/if}
			<label>
				<span>Group by</span>
				<select name="group" value={query.group} onchange={() => apply()}>
					{#each Object.entries(GROUPINGS) as [value, name] (value)}
						<option {value}>{name}</option>
					{/each}
				</select>
			</label>
			</div>
			</details>
			<noscript><button class="link">Apply</button></noscript>
		</form>

		{#if data.job}
			<p class="muted" role="status">Looking up what you have saved…</p>
		{:else if data.failure}
			<div class="failure">
				<p role="alert">{data.failure}</p>
				<Form action="{here}&/complete">
					{#snippet children()}<button class="link">Try again</button>{/snippet}
				</Form>
			</div>
		{/if}

		<p class="visually-hidden" role="status">{data.total} {data.total === 1 ? 'word' : 'words'}</p>

		{#if data.total}
			<Form action="{here}&/cards">
				{#snippet children()}
					<p class="visually-hidden" role="status">{ticked ? `${ticked} selected` : ''}</p>
					<!-- svelte-ignore a11y_no_static_element_interactions -->
					<div class="list" bind:this={list} onchange={count}>
						<!-- Before the words, so that the keyboard gets to it. -->
						<div class="bulk" role="group" aria-label="Selected words">
							<!-- What Enter does in the field of the topic. -->
							<button
								class="visually-hidden"
								formaction="{here}&/topic"
								tabindex="-1"
								aria-hidden="true">Set</button
							>
							{#if ticked}
								<p>
									{ticked} selected
									<button type="button" class="link" onclick={() => tickAll(ticked < shown)}>
										{ticked < shown ? 'Select all' : 'Clear'}
									</button>
								</p>
							{/if}
							<div class="actions">
								<button formaction="{here}&/cards">Learn</button>
								<button formaction="{here}&/known">Know</button>
								<details>
									<summary>More</summary>
									<div class="actions">
										{#if !ticked || paused < ticked}
											<button formaction="{here}&/pause">Pause</button>
										{/if}
										{#if !ticked || paused}
											<button formaction="{here}&/resume">Resume</button>
										{/if}
										<details>
											<summary>Delete</summary>
											<button class="danger" formaction="{here}&/delete">Delete for good</button>
										</details>
										<div class="topic">
											<input
												name="topic"
												aria-label="Topic"
												placeholder="Topic"
												list="topics"
												autocomplete="off"
												maxlength="60"
											/>
											<datalist id="topics">
												{#each data.topics as topic (topic)}<option value={topic}></option>{/each}
											</datalist>
											<button formaction="{here}&/topic">Set</button>
										</div>
									</div>
								</details>
							</div>
						</div>
						{#each data.groups as { name, words, total } (name)}
							<section>
								<h2>{name} <span>{total}</span></h2>
								<ul>
									{#each words as word (word.id)}
										<li class={{ off: word.suspended }}>
											<label class="box">
												<input type="checkbox" name="word" value={word.id} />
												<span class="visually-hidden">Select {word.term}</span>
											</label>
											<a href="/words/{word.id}">
												<b lang={data.learning.code} dir="auto">{word.term}</b>
												<span lang={data.native} dir="auto">
													{word.meaning || (word.draft && data.job ? '…' : '')}
												</span>
											</a>
											{#if word.suspended}<small>Paused</small>{/if}
											<Level level={word.level} />
										</li>
									{/each}
								</ul>
							</section>
						{/each}

						{#if shown < data.total}
							<a
								class="link"
								href="/words{addressOf({ pages: query.limit / PAGE_SIZE + 1 })}"
								data-sveltekit-noscroll>Show more</a>
						{/if}

					</div>
				{/snippet}
			</Form>
		{:else if filtered}
			<p class="muted">No such words. <a href="/words">Show all</a></p>
		{/if}
	{/if}
</Page>

<style>
	.muted {
		margin: 0;
		color: var(--muted);
	}

	.top {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem clamp(0.7rem, 3.5vw, 1.5rem);
	}

	.make {
		justify-self: start;
		margin-block: -0.5rem;
		text-align: left;
	}

	.levels {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	.levels a {
		flex-wrap: wrap;
		max-width: 100%;
		display: inline-flex;
		align-items: center;
		gap: 0.55rem;
		min-height: 2.75rem;
		padding: 0.3rem 0.9rem;
		border: 2px solid transparent;
		border-radius: 1.4rem 1.4rem 1.4rem 0.3rem;
		background: var(--surface);
		color: var(--muted);
		font-weight: 550;
		text-decoration: none;
	}

	.levels a:hover {
		border-color: var(--line);
	}

	.levels [aria-current] {
		border-color: var(--accent);
		color: var(--text);
	}

	.levels strong {
		color: var(--text);
		font-weight: 700;
	}

	.search,
	.search details {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
	}

	.search summary {
		width: fit-content;
		padding: 0;
		background: none;
		color: var(--muted);
	}

	.search summary:hover {
		color: var(--text);
	}

	.filters {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		gap: 0.6rem;
		width: 100%;
	}

	.search label {
		display: grid;
		flex: 1 1 8rem;
		min-width: 0;
		gap: 0.25rem;
		color: var(--muted);
		font-size: 0.925rem;
		font-weight: 550;
	}

	input:not([type='checkbox']),
	select {
		width: 100%;
		min-width: 0;
		min-height: 2.9rem;
		padding: 0.5rem 0.9rem;
		border: 2px solid var(--line);
		border-radius: 0.9rem;
		background: var(--ground);
		color: var(--text);
		font: 400 1.0625rem var(--body);
		text-overflow: ellipsis;
	}

	input::placeholder {
		color: var(--muted);
		opacity: 1;
	}

	.failure {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 1.5rem;
	}

	.failure p {
		margin: 0;
		color: var(--error);
	}

	.list {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		justify-items: start;
		gap: 2rem;
	}

	section {
		width: 100%;
	}

	h2 {
		margin: 0 0 0.4rem;
		font: 650 1.2rem / 1.3 var(--display);
		overflow-wrap: anywhere;
	}

	h2 span {
		color: var(--muted);
		font-weight: 500;
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		display: grid;
		grid-template-columns: 2.75rem minmax(0, 1fr) auto auto;
		align-items: center;
		column-gap: 0.25rem;
		border-top: 1px solid var(--separator);
	}

	li a {
		display: grid;
		padding-block: 0.6rem;
		font-weight: 400;
		text-decoration: none;
		overflow-wrap: anywhere;
	}

	li a:hover b {
		text-decoration: underline;
	}

	li b {
		font-weight: 600;
	}

	li a span,
	small {
		color: var(--muted);
		font-size: 0.95rem;
		line-height: 1.4;
	}

	small {
		padding-right: 0.75rem;
	}

	.off b {
		color: var(--muted);
	}

	li :global(.level) {
		grid-column: 4;
	}

	.box {
		display: grid;
		place-items: center start;
		width: 2.75rem;
		height: 100%;
		min-height: 2.75rem;
		cursor: pointer;
	}

	/* Not under the bar at the bottom. */
	.box input,
	li a {
		scroll-margin-bottom: 9rem;
	}

	.box input {
		width: 1.25rem;
		height: 1.25rem;
		margin: 0;
	}

	/* Only while something is ticked, also without JavaScript. */
	.bulk {
		display: none;
	}

	.list:has(.box input:checked) {
		padding-bottom: 9rem;
	}

	.list:has(.box input:checked) .bulk {
		position: fixed;
		z-index: 1;
		right: 0;
		bottom: 0;
		left: 0;
		display: grid;
		gap: 0.5rem;
		width: min(100% - 2 * var(--gutter), 52rem - 2 * var(--gutter));
		margin-inline: auto;
		padding: 0.9rem 1.1rem calc(0.9rem + env(safe-area-inset-bottom));
		border-radius: 1.4rem 1.4rem 0 0;
		background: var(--raised);
		box-shadow: 0 -1rem 2rem #0008;
	}

	.bulk p {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin: 0;
		font-weight: 650;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: start;
		gap: 0.5rem;
	}

	.actions button,
	summary {
		display: inline-flex;
		align-items: center;
		min-height: 2.75rem;
		padding: 0.4rem 1rem;
		border: 0;
		border-radius: 1.2rem 1.2rem 1.2rem 0.3rem;
		background: var(--ground);
		color: var(--text);
		font: 600 1rem var(--body);
		cursor: pointer;
	}

	.actions button:hover,
	summary:hover {
		background: var(--accent);
		color: var(--on-accent);
	}

	summary {
		list-style: none;
	}

	summary::-webkit-details-marker {
		display: none;
	}

	.bulk details[open] {
		display: grid;
		justify-items: start;
		gap: 0.5rem;
		width: 100%;
	}

	/* No room for the dots next to the names. */
	@media (max-width: 23rem) {
		.levels :global(.level) {
			display: none;
		}
	}

	.topic {
		display: flex;
		flex: 1 1 100%;
		gap: 0.5rem;
	}

	.actions .danger {
		background: var(--accent);
		color: var(--on-accent);
	}
</style>
