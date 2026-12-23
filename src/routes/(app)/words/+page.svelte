<script lang="ts">
	import { tick } from 'svelte';
	import { goto } from '$app/navigation';
	import Failure from '#lib/components/Failure.svelte';
	import Form from '#lib/components/Form.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import Level from '#lib/components/Level.svelte';
	import Menu from '#lib/components/Menu.svelte';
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
		<a class="button" href="/words/new">New words</a>
		<Menu>
			<a class="item" href="/words/anki">Anki</a>
			<a class="item" href="/settings/words">Flashcard settings</a>
		</Menu>
	{/snippet}

	{#if !data.all}
		<p class="muted">Pick a topic, bring <a href="/words/anki">your cards from Anki</a>, or save words during a lesson.</p>
	{:else}
		{#if toReview}
			<a class="review" href="/words/review">
				<strong>{toReview}</strong>
				<span>{toReview === 1 ? 'card' : 'cards'} to review</span>
				<Icon name="next" />
			</a>
		{/if}

		<nav aria-label="How well you know them">
			{#each LEVELS_OF_WORDS as level (level)}
				{#if data.levels[level]}
					<a
						href="/words{addressOf({ show: query.show === level ? '' : level, pages: 1 })}"
						aria-current={query.show === level ? 'true' : undefined}
					>
						<strong>{data.levels[level]}</strong>
						{LEVEL_NAMES[level]}
						<Level {level} decorative />
					</a>
				{/if}
			{/each}
		</nav>

		<form
			class="search"
			role="search"
			bind:this={form}
			onsubmit={(event) => {
				event.preventDefault();
				apply();
			}}
		>
			<input
				type="search"
				name="q"
				aria-label="Search"
				value={query.search}
				placeholder="Search"
				autocomplete="off"
				autocapitalize="none"
				spellcheck="false"
				oninput={() => apply(200)}
			/>
			<details
				open={Boolean(query.topic || query.deck || (query.show && !level)) ||
					query.group !== 'topic'}
			>
				<summary class="round" aria-label="Filter"><Icon name="filter" /></summary>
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
			<noscript><button class="button quiet">Apply</button></noscript>
		</form>

		{#if data.groups.length}
			<div class="tools">
				<label class="chip">
					<input class="visually-hidden" type="checkbox" id="select" />
					<Icon name="check" /> Select
				</label>
				{#if data.levels.saved}
					<Form action="{here}&/allCards">
						{#snippet children()}
							<button class="chip">
								<Icon name="plus" /> Make flashcards of {data.levels.saved} saved
							</button>
						{/snippet}
					</Form>
				{/if}
			</div>
		{/if}

		{#if data.job}
			<p class="muted" role="status">Looking up what you have saved…</p>
		{:else if data.failure}
			<Failure reason={data.failure}>
				<Form action="{here}&/complete">
					{#snippet children()}<button class="button quiet">Try again</button>{/snippet}
				</Form>
			</Failure>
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
								<button class="chip" formaction="{here}&/cards">Learn</button>
								<button class="chip" formaction="{here}&/known">Know</button>
								<details>
									<summary class="chip">More</summary>
									<div class="actions">
										{#if !ticked || paused < ticked}
											<button class="chip" formaction="{here}&/pause">Pause</button>
										{/if}
										{#if !ticked || paused}
											<button class="chip" formaction="{here}&/resume">Resume</button>
										{/if}
										<details>
											<summary class="chip">Delete</summary>
											<button class="chip danger" formaction="{here}&/delete">Delete for good</button>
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
											<button class="chip" formaction="{here}&/topic">Set</button>
										</div>
									</div>
								</details>
							</div>
						</div>
						{#each data.groups as { name, words, total } (name)}
							<section>
								<h2>{name} <small>{total}</small></h2>
								<ul class="rows">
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
								class="button quiet"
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
	.review {
		display: flex;
		align-items: center;
		gap: 0.75rem 1rem;
		padding: 1rem 1.4rem;
		border-radius: var(--bubble-large);
		background: var(--text);
		color: var(--ground);
		font: 650 1.3rem / 1.2 var(--display);
		text-decoration: none;
	}

	.review strong {
		font-size: 3rem;
		font-weight: 800;
		line-height: 1;
		letter-spacing: -0.03em;
	}

	.review :global(svg) {
		width: 1.7rem;
		height: 1.7rem;
		margin-left: auto;
	}

	/* How many words there are of each kind, which also shows only those. */
	nav {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
	}

	nav a {
		display: grid;
		flex: 1 1 6.2rem;
		align-content: start;
		min-width: 0;
		padding: 0.8rem 1rem 0.9rem;
		border: 2px solid transparent;
		border-radius: var(--bubble);
		background: var(--surface);
		color: var(--muted);
		font-weight: 550;
		text-decoration: none;
		overflow-wrap: anywhere;
	}

	nav a:hover {
		border-color: var(--line);
	}

	nav [aria-current] {
		border-color: var(--accent);
		background: var(--raised);
		color: var(--text);
	}

	nav strong {
		color: var(--text);
		font: 750 1.7rem / 1.2 var(--display);
	}

	nav :global(.level) {
		margin-top: 0.4rem;
	}

	.search {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.75rem;
	}

	.search > input {
		padding-right: 3.5rem;
		border-radius: 1.5rem;
	}

	.search summary {
		position: absolute;
		top: 0.125rem;
		right: 0.25rem;
	}

	.search [open] summary {
		color: var(--accent);
	}

	.filters {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		gap: 0.6rem;
	}

	.filters label {
		display: grid;
		flex: 1 1 8rem;
		min-width: 0;
		gap: 0.25rem;
		color: var(--muted);
		font-size: 0.925rem;
		font-weight: 550;
	}

	.filters select {
		color: var(--text);
	}

	.list {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		justify-items: start;
		gap: 1.75rem;
	}

	section {
		width: 100%;
	}

	h2 {
		margin: 0 0 0.6rem;
	}

	li {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto auto;
		align-items: center;
		padding-inline: clamp(1.1rem, 4vw, 1.5rem);
	}

	li:hover {
		background: color-mix(in oklab, var(--surface), var(--raised));
	}

	li a {
		display: grid;
		grid-column: 2;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
		gap: 0 1.5rem;
		padding-block: 0.7rem;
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

	li a span {
		color: var(--muted);
	}

	li small {
		padding-right: 0.75rem;
	}

	.off b {
		color: var(--muted);
	}

	li :global(.level) {
		grid-column: 4;
	}

	.tools {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	.tools label {
		cursor: pointer;
	}

	.tools label:has(:checked) {
		background: var(--text);
		color: var(--ground);
	}

	.tools label:has(:focus-visible) {
		outline: 3px solid var(--accent);
		outline-offset: 2px;
	}

	/* The boxes are there only while words are being picked, also without JavaScript. */
	.box {
		display: none;
	}

	:global(main:has(#select:checked)) .box {
		display: grid;
		place-items: center;
		margin-left: -0.9rem;
		width: 3rem;
		height: 100%;
		min-height: 2.75rem;
		cursor: pointer;
	}

	/* Not under the bar at the bottom. */
	.box input,
	li a {
		scroll-margin-bottom: 14rem;
	}

	.box input {
		width: 1.25rem;
		height: 1.25rem;
	}

	/* Only while something is ticked. */
	.bulk {
		display: none;
	}

	:global(main:has(#select:checked)) .list:has(.box input:checked) {
		padding-bottom: 9rem;
	}

	:global(main:has(#select:checked)) .list:has(.box input:checked) .bulk {
		position: sticky;
		z-index: 2;
		top: 0.75rem;
		display: grid;
		gap: 0.5rem;
		width: 100%;
		padding: 0.8rem 1rem 0.9rem;
		border-radius: var(--bubble);
		background: var(--raised);
		box-shadow: var(--shadow);
	}

	/* On a phone the thumb is at the bottom. */
	@media (max-width: 63.99rem) {
		:global(main:has(#select:checked)) .list:has(.box input:checked) .bulk {
			position: fixed;
			inset: auto 0.6rem calc(var(--tabs) + 0.6rem);
			width: auto;
		}
	}

	.bulk p {
		display: flex;
		align-items: center;
		justify-content: space-between;
		font-weight: 650;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: start;
		gap: 0.5rem;
	}

	.actions .chip:not(:hover) {
		background: var(--ground);
	}

	.bulk details[open] {
		display: grid;
		justify-items: start;
		gap: 0.5rem;
		width: 100%;
	}

	.topic .chip {
		flex: none;
	}

	.topic {
		display: flex;
		flex: 1 1 100%;
		gap: 0.5rem;
	}

	.actions .danger:not(:hover) {
		background: var(--accent);
		color: var(--on-accent);
	}
</style>
