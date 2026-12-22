<script lang="ts">
	import CardFace from '#lib/components/CardFace.svelte';
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import Level from '#lib/components/Level.svelte';
	import Page from '#lib/components/Page.svelte';
	import Save from '#lib/components/Save.svelte';
	import {
		formatInterval,
		LEVEL_NAMES,
		LINK_NAMES,
		RATINGS,
		WORD_KINDS,
		type Direction
	} from '#lib/words.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const { word } = $derived(data);
	const text = $derived(form?.text ?? word);
	const paused = $derived(data.cards.length > 0 && data.cards.every((card) => card.suspended));
	const answered = $derived(data.cards.some(({ reps }) => reps));

	const DAY = 24 * 60 * 60_000;
	const NAMES: Record<Direction, string> = {
		recognise: 'Word to meaning',
		produce: 'Meaning to word'
	};
	const KINDS: Record<(typeof WORD_KINDS)[number], string> = {
		noun: 'Noun',
		verb: 'Verb',
		adjective: 'Adjective',
		adverb: 'Adverb',
		phrase: 'Phrase',
		other: 'Other'
	};
	function dueName(days: number | null) {
		if (days === null) return 'New';
		if (days <= 0) return 'Due today';
		return days === 1 ? 'Tomorrow' : `In ${formatInterval(days * DAY)}`;
	}
	const ago = (days: number) =>
		days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : `${formatInterval(days * DAY)} ago`;
</script>

<svelte:head>
	<title>{word.term} – Tonguetied</title>
</svelte:head>

<Page title={word.term} back={{ href: '/words', name: 'Words' }}>
	{#snippet actions()}
		<span class="level"><Level level={data.level} decorative /> {LEVEL_NAMES[data.level]}</span>
	{/snippet}

	<div class="buttons">
		{#if word.known}
			<Form action="?/unknown">
				{#snippet children()}<button class="button">I don’t know it after all</button>{/snippet}
			</Form>
		{:else}
			{#if !data.cards.length}
				<Form action="?/cards">
					{#snippet children()}<button class="button">Make flashcards</button>{/snippet}
				</Form>
			{/if}
			<Form action="?/known">
				{#snippet children()}<button class="link">I know it</button>{/snippet}
			</Form>
			{#if data.cards.length}
				<Form action={paused ? '?/resume' : '?/pause'}>
					{#snippet children()}<button class="link">{paused ? 'Resume' : 'Pause'}</button>{/snippet}
				</Form>
			{/if}
		{/if}
	</div>

	{#if data.cards.length && word.meaning}
		<div class="card">
			<CardFace
				{word}
				direction="produce"
				side="back"
				design={data.design}
				lang={data.learning.code}
				native={data.native}
			/>
		</div>
	{/if}

	{#if data.links.length}
		<section aria-labelledby="links-title">
			<h2 id="links-title">Related</h2>
			<ul class="links">
				{#each data.links as { id, term, meaning, how } (id)}
					<li>
						<a href="/words/{id}">
							<b lang={data.learning.code} dir="auto">{term}</b>
							<span lang={data.native} dir="auto">{meaning}</span>
						</a>
						<small>{LINK_NAMES[how]}</small>
						{#if how === 'confusable' || how === 'similar'}
							<details>
								<summary class="link">Same word?</summary>
								<Form action="?/merge">
									{#snippet children()}
										<button class="link" name="other" value={id}>
											Merge into “{word.term}”
										</button>
									{/snippet}
								</Form>
							</details>
						{/if}
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if data.cards.length}
		<section aria-labelledby="cards-title">
			<h2 id="cards-title">Flashcards</h2>
			<table>
				<tbody>
					{#each data.cards as { direction, dueIn, recall, lapses, suspended } (direction)}
						<tr>
							<th scope="row">{NAMES[direction]}</th>
							<td>{suspended ? 'Paused' : word.known ? 'Not asked' : dueName(dueIn)}</td>
							<td>{recall === null ? '' : `${Math.round(recall * 100)}% remembered`}</td>
							<td>{lapses ? `Forgotten ${lapses}×` : ''}</td>
						</tr>
					{/each}
				</tbody>
			</table>
			{#if data.cards.length < 2}
				<Form action="?/otherCard">
					{#snippet children()}<button class="link">Add the other direction</button>{/snippet}
				</Form>
			{/if}
			{#if data.history.length}
				<details>
					<summary class="link">Answers so far</summary>
					<ol class="history">
						{#each data.history as { at, rating, direction, interval, daysAgo } (at.getTime() + direction)}
							<li>
								<span>{ago(daysAgo)}</span>
								<b>{RATINGS[rating - 1]?.name}</b>
								<span>{interval ? `next in ${formatInterval(interval * DAY)}` : ''}</span>
							</li>
						{/each}
					</ol>
				</details>
			{/if}
		</section>
	{/if}

	<section aria-labelledby="edit-title">
		<h2 id="edit-title">Edit</h2>
		<Form action="?/save">
			{#snippet children(pending)}
				<Field
					name="term"
					label={data.learning.name}
					value={text.term}
					error={form?.termError}
					lang={data.learning.code}
					autocomplete="off"
					maxlength={200}
				/>
				{#if form?.same}<a class="link" href="/words/{form.same}">Go to that word</a>{/if}
				<Field
					name="meaning"
					label="Meaning"
					value={text.meaning}
					error={form?.meaningError}
					lang={data.native}
					autocomplete="off"
					maxlength={500}
				/>
				<Field name="example" label="Example" value={text.example} lang={data.learning.code} autocomplete="off" required={false} />
				<Field name="exampleMeaning" label="Meaning of the example" value={text.exampleMeaning} lang={data.native} autocomplete="off" required={false} />
				<Field name="note" label="Note" value={text.note} lang={data.native} autocomplete="off" required={false} />
				<Field name="topic" label="Topic" value={text.topic} list="word-topics" autocomplete="off" maxlength={60} required={false} />
				<datalist id="word-topics">
					{#each data.topics as topic (topic)}<option value={topic}></option>{/each}
				</datalist>
				<label class="kind">
					<span>Part of speech</span>
					<select name="kind" value={text.kind}>
						{#each WORD_KINDS as kind (kind)}<option value={kind}>{KINDS[kind]}</option>{/each}
					</select>
				</label>
				<Save label="Save" {pending} saved={form?.saved} />
			{/snippet}
		</Form>
	</section>

	<section class="buttons">
		{#if answered}
			<details>
				<summary class="link">Start over</summary>
				<Form action="?/reset">
					{#snippet children()}<button class="button">Learn it from the beginning</button>{/snippet}
				</Form>
			</details>
		{/if}
		<details>
			<summary class="link">Delete</summary>
			<Form action="?/delete">
				{#snippet children()}<button class="button">Delete for good</button>{/snippet}
			</Form>
		</details>
		{#if word.lessonId}<a class="link" href="/teacher/{word.lessonId}">The lesson it is from</a>{/if}
		{#if word.textId}<a class="link" href="/reading/{word.textId}">The text it is from</a>{/if}
		{#if word.ankiDeck}<p>In Anki: {word.ankiDeck}</p>{/if}
	</section>
</Page>

<style>
	.level {
		display: inline-flex;
		align-items: center;
		gap: 0.6rem;
		color: var(--muted);
	}

	.buttons {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 1.75rem;
	}

	.buttons p {
		margin: 0;
		color: var(--muted);
	}

	/* The card lies on the page itself; its own ground is for Anki. */
	.card :global(.tt) {
		padding: 0;
		background: none;
	}

	.card :global(.tt-card) {
		max-width: none;
		min-height: 18rem;
	}

	h2 {
		margin: 0 0 0.9rem;
		font: 650 1.25rem / 1.3 var(--display);
	}

	ul,
	ol {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.links li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 1.25rem;
		border-top: 1px solid var(--separator);
	}

	.links a {
		display: grid;
		flex: 1 1 10rem;
		padding-block: 0.6rem;
		font-weight: 400;
		text-decoration: none;
		overflow-wrap: anywhere;
	}

	.links a:hover b {
		text-decoration: underline;
	}

	.links span,
	small {
		color: var(--muted);
		font-size: 0.95rem;
	}

	summary {
		list-style: none;
	}

	summary::-webkit-details-marker {
		display: none;
	}

	.links summary {
		font-weight: 500;
		font-size: 0.95rem;
		color: var(--muted);
	}

	table {
		width: 100%;
		border-collapse: collapse;
	}

	tr {
		display: flex;
		flex-wrap: wrap;
		gap: 0 1.5rem;
		padding-block: 0.6rem;
		border-top: 1px solid var(--separator);
	}

	th {
		flex: 1 0 10rem;
		font-weight: 600;
		text-align: left;
	}

	td {
		padding: 0;
		color: var(--muted);
	}

	td:empty {
		display: none;
	}

	.history li {
		display: grid;
		grid-template-columns: 7rem 4rem 1fr;
		gap: 0.75rem;
		padding-block: 0.25rem;
		color: var(--muted);
	}

	.history b {
		color: var(--text);
		font-weight: 600;
	}

	.kind {
		display: grid;
		gap: 0.4rem;
		font-weight: 650;
	}

	select {
		min-height: 3.25rem;
		padding: 0.75rem 1rem;
		border: 2px solid var(--line);
		border-radius: 0.9rem;
		background: var(--ground);
		color: inherit;
		font: 400 1.0625rem var(--body);
	}
</style>
